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

// Request handlers; PipeServer runs every call on the main thread.
public static class Api
{
    const double MaxModifier = 1_000_000;

    static readonly JsonSerializerOptions Json = new()
    {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
    };

    static ApiResponse Ok(object o) => new(200, JsonSerializer.Serialize(o, Json));
    static ApiResponse Fail(int status, string error) => new(status, JsonSerializer.Serialize(new { error }, Json));

    public static ApiResponse Handle(ApiRequest req)
    {
        try
        {
            return req.Op switch
            {
                "state" => State(),
                "values" => Values(),
                "log" => LogSince(req.Args),
                "sources" => Sources(req.Args),
                "rule" => PutRule(req.Args),
                "set" => SetValue(req.Args),
                "lock" => Lock(req.Args),
                _ => Fail(404, "unknown-op"),
            };
        }
        catch (Exception e)
        {
            Plugin.Log.LogError($"API {req.Op} failed: {e}");
            return Fail(500, e.GetType().Name + ": " + e.Message);
        }
    }

    static ApiResponse State() => Ok(new
    {
        game = Application.productName,
        ready = GameState.Ready,
        epoch = GameState.Epoch,
        names = GameJson.Captured && GameJson.FieldTitles.Count > 0,
        namesError = GameJson.Error,
        logSeq = WriteHooks.LastSeq,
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
        return Ok(new { ready = true, epoch = GameState.Epoch, tables, rules = Rules.All, locks = Rules.Locks });
    }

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

    static ApiResponse PutRule(JsonElement args)
    {
        var field = Str(args, "field");
        var info = field == null ? null : GameState.Field(field);
        if (info == null || !info.Numeric || info.Field == "id") return Fail(400, "bad-field");
        double? inc = Num(args, "inc"), dec = Num(args, "dec");
        if (HasNonNumber(args, "inc") || HasNonNumber(args, "dec") || Math.Abs(inc ?? 0) > MaxModifier || Math.Abs(dec ?? 0) > MaxModifier)
            return Fail(400, "bad-modifier");
        var excluded = new HashSet<string>();
        if (args.ValueKind == JsonValueKind.Object && args.TryGetProperty("excluded", out var ex) && ex.ValueKind == JsonValueKind.Array)
            foreach (var e in ex.EnumerateArray())
                if (e.ValueKind == JsonValueKind.String) excluded.Add(e.GetString());
        Rules.Put(field, new Rule { Inc = inc, Dec = dec, Excluded = excluded });
        return Ok(new { rules = Rules.All });
    }

    static ApiResponse SetValue(JsonElement args)
    {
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
        WriteHooks.ModWrite(path, value, "ui");
        var stored = GameState.Get(path);
        if (Rules.TryGetLock(path, out _)) Rules.SetLock(path, stored);
        return Ok(new { path, value = stored, locks = Rules.Locks });
    }

    static ApiResponse Lock(JsonElement args)
    {
        var path = Str(args, "path");
        var error = ValidateCell(path, out _);
        if (error != null) return Fail(400, error);
        var on = args.ValueKind == JsonValueKind.Object && args.TryGetProperty("on", out var o) && o.ValueKind == JsonValueKind.True;
        Rules.SetLock(path, on ? GameState.Get(path) : null);
        return Ok(new { locks = Rules.Locks });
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

    static string Str(JsonElement args, string name) =>
        args.ValueKind == JsonValueKind.Object && args.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.String ? p.GetString() : null;

    static double? Num(JsonElement args, string name) =>
        args.ValueKind == JsonValueKind.Object && args.TryGetProperty(name, out var p) && p.ValueKind == JsonValueKind.Number
            && p.TryGetDouble(out var d) && double.IsFinite(d) ? d : null;

    static bool HasNonNumber(JsonElement args, string name) =>
        args.ValueKind == JsonValueKind.Object && args.TryGetProperty(name, out var p)
            && p.ValueKind is not (JsonValueKind.Number or JsonValueKind.Null);
}
