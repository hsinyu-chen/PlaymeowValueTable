using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.Encodings.Web;
using System.Text.Json;
using UnityEngine;

namespace PlaymeowValueTable;

// Args is default (Undefined) when the request carried none; every reader checks for an object.
public sealed record ApiRequest(string Op, JsonElement Args);

public sealed record ApiResponse(int Status, string Json);

// Request handlers; PipeServer runs Handle on the main thread, except for the replies NeedsMainThread rules out.
public static class Api
{
    const double MaxModifier = 1_000_000;
    // NOTES.md, "Protocol version": bumped on any op or shape change a client may rely on, additions included.
    const int ProtocolVersion = 2;
    // The oldest client protocol this mod still serves correctly; raised only on an incompatible change.
    const int MinClientProtocol = 2;

    static readonly JsonSerializerOptions Json = new()
    {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
    };

    static ApiResponse Ok(object o) => new(200, JsonSerializer.Serialize(o, Json));
    static ApiResponse Fail(int status, string error, string message = null) =>
        new(status, message == null ? JsonSerializer.Serialize(new { error }, Json) : JsonSerializer.Serialize(new { error, message }, Json));

    const string HelloOp = "hello";

    // Application.productName, read on the main thread before the pipe starts.
    static string _game;

    public static void Start() => _game = Application.productName;

    // hello holds only constants. With an unsupported engine nothing is patched, so nothing state reports ever changes and
    // every other op fails the same way. Neither touches the game, so the pipe thread answers them and a game that is busy
    // loading, or paused while unfocused, still does.
    public static bool NeedsMainThread(string op) => op != HelloOp && EngineHost.Engine != null;

    public static ApiResponse Handle(ApiRequest req)
    {
        if (req.Op == HelloOp) return Ok(new { api = ProtocolVersion, minClient = MinClientProtocol, version = MyPluginInfo.PLUGIN_VERSION });
        if (EngineHost.Engine == null && req.Op != "state") return Fail(501, "engine-unsupported", EngineHost.Status.Text);
        try
        {
            return req.Op switch
            {
                "state" => State(),
                "values" => Values(),
                "log" => LogSince(req.Args),
                "sources" => Sources(req.Args),
                "transform" => PutTransform(req.Args),
                "enable" => PutEnabled(req.Args),
                "set" => SetValue(req.Args),
                "lock" => Lock(req.Args),
                "pin" => Pin(req.Args),
                "titles" => PutTitles(req.Args),
                _ => Fail(404, "unknown-op"),
            };
        }
        catch (DataFileNewerException e)
        {
            return Fail(409, "data-file-newer", e.Message);
        }
        catch (Exception e)
        {
            Plugin.Log.LogError($"API {req.Op} failed: {e}");
            return Fail(500, e.GetType().Name + ": " + e.Message);
        }
    }

    static ApiResponse State() => Ok(new
    {
        game = _game,
        ready = GameState.Ready,
        epoch = GameState.Epoch,
        revision = DataFile.Revision,
        names = GameJson.Captured && GameJson.FieldTitles.Count > 0,
        namesError = GameJson.Error,
        scriptEngineError = ScriptCompiler.Unavailable,
        newerDataFiles = DataFile.Newer.Select(f => new { file = f.Name, version = f.NewerVersion }),
        logSeq = WriteHooks.LastSeq,
        engine = new { supported = EngineHost.Status.Supported, family = EngineHost.Status.Family, reason = EngineHost.Status.Reason, missing = EngineHost.Status.Missing },
    });

    static ApiResponse Values()
    {
        if (!GameState.Ready) return Ok(new { ready = false });
        var tables = GameState.ReadAll().Select(t => new
        {
            id = t.Table,
            title = GameJson.TableTitleOf(t.Table),
            fields = t.Fields.Select(f =>
            {
                var info = GameState.Field(f.Key);
                return new
                {
                    id = f.Field,
                    title = GameJson.TitleOf(f.Key),
                    type = info?.Type,
                    min = info?.Min,
                    max = info?.Max,
                    numeric = info?.Numeric ?? false,
                    writes = WriteShape(f.Key),
                };
            }),
            rows = t.Rows.Select(r => new { id = r.Id, label = r.Label, cells = r.Cells }),
        });
        var (transforms, cellTransforms) = TransformsView();
        return Ok(new
        {
            ready = true, epoch = GameState.Epoch, revision = DataFile.Revision, tables, transforms, cellTransforms,
            locks = Rules.Locks, pins = Pins.All, titles = Titles.All,
        });
    }

    // The field transforms and the cell transforms. Exactly one of multiplier / script is non-null. script.inactive = why
    // it does not run (null when it does); errors / lastError = failed runs since it was saved or loaded. appliesToNone
    // describes the transform's filter and effect whether or not it is enabled.
    static (Dictionary<string, object> Fields, Dictionary<string, object> Cells) TransformsView()
    {
        var (fields, cells) = (new Dictionary<string, object>(), new Dictionary<string, object>());
        foreach (var (key, t) in Rules.All)
        {
            var m = t.Effect as Multiplier;
            var s = t.Effect as Script;
            (Rules.IsCellPath(key) ? cells : fields)[key] = new
            {
                excluded = t.Excluded,
                enabled = t.Enabled,
                appliesToNone = AppliesToNone(FormulaClassifier.FieldKey(key) ?? key, t),
                multiplier = m == null ? null : new { inc = m.Inc, dec = m.Dec },
                script = s == null ? null : new { source = s.Source, inactive = s.Inactive, errors = s.Errors, lastError = s.LastError },
            };
        }
        return (fields, cells);
    }

    // The field has indexed write sources and the transform acts on none of them; false when the game JSON was not indexed.
    static bool AppliesToNone(string fieldKey, Transform t) =>
        GameJson.Sources.TryGetValue(fieldKey, out var s) && (s.Relative.Count > 0 || s.Absolute > 0)
        && !s.Relative.Keys.Any(t.Applies) && !(s.Absolute > 0 && t.Applies(FormulaClassifier.AbsoluteSource));

    // "relative" = only ±self writes, "mixed" = ±self plus resets/recomputes, "absolute" = never ±self,
    // "none" = no bind job writes it, null = the game JSON was not indexed.
    static string WriteShape(string fieldKey)
    {
        if (!GameJson.Captured) return null;
        if (!GameJson.Sources.TryGetValue(fieldKey, out var s)) return "none";
        if (s.Relative.Count == 0) return "absolute";
        return s.Absolute == 0 ? "relative" : "mixed";
    }

    static ApiResponse LogSince(JsonElement args)
    {
        var since = (long)(Num(args, "since") ?? 0);
        var entries = WriteHooks.Since(since).Select(e => new
        {
            seq = e.Seq,
            time = e.Time.ToString("HH:mm:ss", CultureInfo.InvariantCulture),
            path = e.Path,
            old = e.Old,
            @new = e.New,
            final = e.Final,
            source = e.Source,
            origin = e.Origin,
            client = e.Client,
        });
        return Ok(new { last = WriteHooks.LastSeq, entries });
    }

    static ApiResponse Sources(JsonElement args)
    {
        var field = Str(args, "field");
        if (field == null || !GameJson.Sources.TryGetValue(field, out var s))
            return Ok(new { indexed = GameJson.Captured, relative = Array.Empty<object>(), absolute = 0 });
        var relative = s.Relative.OrderByDescending(kv => kv.Value).Select(kv =>
        {
            var (op, refs) = FormulaClassifier.Parse(kv.Key);
            return new { key = kv.Key, op = op.ToString(), refs, count = kv.Value };
        });
        return Ok(new { indexed = true, relative, absolute = s.Absolute });
    }

    // {field | cell, excluded?, multiplier?: {inc, dec}} or {field | cell, excluded?, script?: string}; a request with no
    // effect, an empty multiplier or a blank script removes the target's transform. A script is compiled here, so a saved
    // one always compiled. Setting a transform needs the numeric field or the cell; removing one takes any well-formed key,
    // also one whose field or cell is gone, like unpinning. Setting keeps the target's enabled state; a new one is enabled.
    static ApiResponse PutTransform(JsonElement args)
    {
        if (ReadTarget(args, out var key, out var cell) is { } bad) return bad;
        var multiplier = Prop(args, "multiplier");
        var script = Prop(args, "script");
        if (multiplier != null && script != null) return Fail(400, "bad-request", "Give \"multiplier\" or \"script\", not both.");
        IEffect effect = null;
        if (multiplier is { } factors)
        {
            if (factors.ValueKind != JsonValueKind.Object) return Fail(400, "bad-request", "\"multiplier\" must be an object {inc, dec}.");
            double? inc = Num(factors, "inc"), dec = Num(factors, "dec");
            if (HasNonNumber(factors, "inc") || HasNonNumber(factors, "dec") || Math.Abs(inc ?? 0) > MaxModifier || Math.Abs(dec ?? 0) > MaxModifier)
                return Fail(400, "bad-modifier");
            var m = new Multiplier(inc, dec);
            if (!m.IsEmpty) effect = m;
        }
        else if (script is { } text)
        {
            if (text.ValueKind != JsonValueKind.String) return Fail(400, "bad-request", "\"script\" must be a string.");
            var source = text.GetString().Trim();
            if (source.Length > 0)
            {
                var compiled = ScriptCompiler.Compile(source);
                if (compiled.Status == CompileStatus.EngineUnavailable) return Fail(503, "no-script-engine", compiled.Message);
                if (compiled.Status == CompileStatus.BadScript) return Fail(400, "bad-script", compiled.Message);
                effect = new Script(key, source, compiled);
            }
        }
        if (effect != null && !cell && !EditableField(key)) return Fail(400, "bad-field");
        if (effect != null && cell && ValidateCell(key, out _) is { } error) return Fail(400, error);
        var excluded = new HashSet<string>();
        if (Prop(args, "excluded") is { ValueKind: JsonValueKind.Array } ex)
            foreach (var e in ex.EnumerateArray())
                if (e.ValueKind == JsonValueKind.String) excluded.Add(e.GetString());
        Rules.Put(key, effect == null ? null : new Transform(excluded, effect, Rules.All.GetValueOrDefault(key)?.Enabled ?? true));
        return TransformsReply();
    }

    // {field | cell, enabled}: switches the target's saved transform on or off, keeping its settings and run counters.
    // Takes any well-formed key, also one whose field or cell is gone or whose script does not run.
    static ApiResponse PutEnabled(JsonElement args)
    {
        if (ReadTarget(args, out var key, out _) is { } bad) return bad;
        if (!Rules.SetEnabled(key, IsTrue(args, "enabled"))) return Fail(400, "bad-request", $"\"{key}\" has no transform.");
        return TransformsReply();
    }

    static ApiResponse TransformsReply()
    {
        var (transforms, cellTransforms) = TransformsView();
        return Ok(new { transforms, cellTransforms });
    }

    // A transform's target, exactly one of "field" (a field key) and "cell" (a cell path), well-formed; the failure or null.
    static ApiResponse ReadTarget(JsonElement args, out string key, out bool cell)
    {
        key = null;
        var f = Prop(args, "field");
        var c = Prop(args, "cell");
        cell = c != null;
        if ((f == null) == (c == null)) return Fail(400, "bad-request", "Give \"field\" or \"cell\", exactly one.");
        if ((f ?? c).Value.ValueKind != JsonValueKind.String) return Fail(400, "bad-request", $"\"{(cell ? "cell" : "field")}\" must be a string.");
        key = (f ?? c).Value.GetString();
        if (cell) return Rules.IsCellPath(key) ? null : Fail(400, "bad-path");
        return Rules.IsFieldKey(key) ? null : Fail(400, "bad-field");
    }

    // Transforms go on numeric game fields only, never on "id".
    static bool EditableField(string field)
    {
        var info = field == null ? null : GameState.Field(field);
        return info != null && info.Numeric && info.Field != "id";
    }

    static ApiResponse SetValue(JsonElement args)
    {
        var client = Str(args, "client");
        if (client is not ("app" or "mcp")) return Fail(400, "bad-client", "\"client\" must be \"app\" or \"mcp\".");
        var path = Str(args, "path");
        var error = ValidateCell(path, out var info);
        if (error != null) return Fail(400, error);
        var raw = Str(args, "value");
        if (!GameState.TryNumber(raw, out var v)) return Fail(400, "bad-value");
        string value;
        if (info.IsInteger)
        {
            if (v != Math.Floor(v) || v < int.MinValue || v > int.MaxValue) return Fail(400, "bad-value");
            value = ((long)v).ToString(CultureInfo.InvariantCulture);
        }
        else value = v.ToString("0.###############", CultureInfo.InvariantCulture);
        Rules.ClearCarry(path);
        WriteHooks.ModWrite(path, value, "ui", client);
        var stored = GameState.Get(path);
        if (Rules.TryGetLock(path, out _)) Rules.SetLock(path, stored);
        return Ok(new { path, value = stored, locks = Rules.Locks });
    }

    // Locking needs an existing numeric cell; unlocking takes any cell path, so a lock whose cell is gone can be removed.
    static ApiResponse Lock(JsonElement args)
    {
        var path = Str(args, "path");
        var on = IsTrue(args, "on");
        var error = on ? ValidateCell(path, out _) : Rules.IsCellPath(path) ? null : "bad-path";
        if (error != null) return Fail(400, error);
        Rules.SetLock(path, on ? GameState.Get(path) : null);
        return Ok(new { locks = Rules.Locks });
    }

    // Pinning needs an existing cell of any type; unpinning takes any path, so a pin whose cell is gone can be removed.
    static ApiResponse Pin(JsonElement args)
    {
        var path = Str(args, "path");
        var on = IsTrue(args, "on");
        if (path == null) return Fail(400, "bad-path");
        if (on)
        {
            if (!GameState.Ready) return Fail(400, "not-ready");
            if (FormulaClassifier.FieldKey(path) == null || GameState.Get(path) == null) return Fail(400, "bad-path");
        }
        Pins.Set(path, on);
        return Ok(new { pins = Pins.All });
    }

    // {entries: {"<original>": "<translation>" | null}}: null or a blank translation deletes the entry. The whole batch
    // is checked before any of it is applied.
    static ApiResponse PutTitles(JsonElement args)
    {
        if (Prop(args, "entries") is not { ValueKind: JsonValueKind.Object } entries)
            return Fail(400, "bad-request", "\"entries\" must be an object {\"<original>\": \"<translation>\" | null}.");
        var batch = new Dictionary<string, string>();
        foreach (var e in entries.EnumerateObject())
        {
            if (e.Name.Length == 0) return Fail(400, "bad-request", "An original title is empty.");
            string translation = null;
            if (e.Value.ValueKind == JsonValueKind.String) translation = e.Value.GetString().Trim();
            else if (e.Value.ValueKind != JsonValueKind.Null)
                return Fail(400, "bad-request", $"The translation of \"{e.Name}\" must be a string or null.");
            if (translation?.Length > Titles.MaxLength)
                return Fail(400, "bad-request", $"The translation of \"{e.Name}\" is longer than {Titles.MaxLength} characters.");
            batch[e.Name] = translation is { Length: > 0 } ? translation : null;
        }
        Titles.Merge(batch);
        return Ok(new { titles = Titles.All });
    }

    // Only existing numeric cells of game tables may be written: never sys.* or arbitrary paths.
    static string ValidateCell(string path, out FieldInfo info)
    {
        info = null;
        if (!GameState.Ready) return "not-ready";
        var field = FormulaClassifier.FieldKey(path);
        info = field == null ? null : GameState.Field(field);
        if (info == null || !info.Numeric || info.Field == "id") return "bad-path";
        var row = path.Substring(path.LastIndexOf('.') + 1);
        if (!int.TryParse(row, NumberStyles.None, CultureInfo.InvariantCulture, out _) || GameState.Get(path) == null) return "bad-path";
        return null;
    }

    // The member, or null when it is missing or JSON null.
    static JsonElement? Prop(JsonElement args, string name) =>
        args.ValueKind == JsonValueKind.Object && args.TryGetProperty(name, out var p) && p.ValueKind != JsonValueKind.Null ? p : null;

    // A switch member: on only when it is JSON true.
    static bool IsTrue(JsonElement args, string name) =>
        args.ValueKind == JsonValueKind.Object && args.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.True;

    static string Str(JsonElement args, string name) =>
        args.ValueKind == JsonValueKind.Object && args.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.String ? p.GetString() : null;

    static double? Num(JsonElement args, string name) =>
        args.ValueKind == JsonValueKind.Object && args.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.Number
            && p.TryGetDouble(out var d) && double.IsFinite(d) ? d : null;

    static bool HasNonNumber(JsonElement args, string name) =>
        args.ValueKind == JsonValueKind.Object && args.TryGetProperty(name, out var p)
            && p.ValueKind is not (JsonValueKind.Number or JsonValueKind.Null);
}
