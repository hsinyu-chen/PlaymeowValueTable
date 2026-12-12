using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Text.Json;
using Il2CppInterop.Runtime.InteropTypes.Arrays;
using UnityEngine;

namespace PlaymeowValueTable;

public sealed class FieldSources
{
    public readonly Dictionary<string, int> Relative = new();
    public int Absolute;
}

// What the engine drops on deserialization: table/field titles and every bind job's formula.
// Read once from the game JSON TextAsset while the engine decodes it.
public static class GameJson
{
    public static bool Captured { get; private set; }
    public static string Error { get; private set; }
    public static readonly Dictionary<string, string> TableTitles = new();
    public static readonly Dictionary<string, string> FieldTitles = new(); // "table.field"
    public static readonly Dictionary<string, FieldSources> Sources = new(); // "table.field"

    static readonly byte[] Head = "{\"app\":"u8.ToArray();
    const int MinLength = 1 << 20;

    // TextAsset.DecodeString has its own native body; the compiler-generated RunApp lambdas share
    // folded code with unrelated methods, so they must not be detoured.
    public static readonly GameHook Hook = new(new GameMethod(typeof(TextAsset), "DecodeString", typeof(Il2CppStructArray<byte>)), typeof(DecodeStringPatch));

    static class DecodeStringPatch
    {
        static void Prefix(Il2CppStructArray<byte> bytes)
        {
            if (Captured || bytes == null || bytes.Length < MinLength) return;
            try { TryCapture(bytes); }
            catch (Exception e) { Error = e.Message; Plugin.Log.LogError("Game JSON capture failed: " + e); }
        }
    }

    static unsafe void TryCapture(Il2CppStructArray<byte> bytes)
    {
        var data = (byte*)(bytes.Pointer + 4 * IntPtr.Size);
        var json = new ReadOnlySpan<byte>(data, bytes.Length);
        if (!json.StartsWith(Head)) return;
        Captured = true;
        var sw = Stopwatch.StartNew();
        ReadTitles(json);
        var tTitles = sw.ElapsedMilliseconds;
        IndexJobs(json);
        Plugin.Log.LogInfo($"Game JSON: {bytes.Length / 1048576} MB, {TableTitles.Count} tables, {FieldTitles.Count} field titles ({tTitles} ms), {Sources.Count} written fields ({sw.ElapsedMilliseconds} ms total)");
    }

    static void ReadTitles(ReadOnlySpan<byte> json)
    {
        var r = new Utf8JsonReader(json, new JsonReaderOptions { MaxDepth = 4096 });
        r.Read();
        while (r.Read() && r.TokenType == JsonTokenType.PropertyName)
        {
            var isDb = r.ValueTextEquals("db"u8);
            r.Read();
            if (!isDb) { r.Skip(); continue; }
            var start = (int)r.TokenStartIndex;
            r.Skip();
            using var doc = JsonDocument.Parse(json.Slice(start, (int)r.BytesConsumed - start).ToArray());
            foreach (var table in doc.RootElement.EnumerateObject())
            {
                if (table.Value.TryGetProperty("title", out var tt) && tt.ValueKind == JsonValueKind.String)
                    TableTitles[table.Name] = tt.GetString();
                if (!table.Value.TryGetProperty("items", out var items) || !items.TryGetProperty("properties", out var props)) continue;
                foreach (var field in props.EnumerateObject())
                    if (field.Value.TryGetProperty("title", out var ft) && ft.ValueKind == JsonValueKind.String)
                        FieldTitles[table.Name + "." + field.Name] = ft.GetString();
            }
            return;
        }
        Error = "no top-level \"db\" in game JSON";
    }

    struct Frame
    {
        public bool FromObject, TypeDb;
        public string To, From;
    }

    enum Pending : byte { None, Type, To, From, InnerFrom }

    // Streams the whole document once and records every {"type":"db","to":"db.…","from":{"from":…}} job.
    static void IndexJobs(ReadOnlySpan<byte> json)
    {
        var r = new Utf8JsonReader(json, new JsonReaderOptions { MaxDepth = 4096 });
        var stack = new Frame[256];
        int depth = 0;
        var pending = Pending.None;
        while (r.Read())
        {
            switch (r.TokenType)
            {
                case JsonTokenType.PropertyName:
                    pending = r.ValueTextEquals("type"u8) ? Pending.Type
                        : r.ValueTextEquals("to"u8) ? Pending.To
                        : r.ValueTextEquals("from"u8) ? (stack[depth - 1].FromObject ? Pending.InnerFrom : Pending.From)
                        : Pending.None;
                    break;
                case JsonTokenType.StartObject:
                case JsonTokenType.StartArray:
                    if (depth == stack.Length) Array.Resize(ref stack, depth * 2);
                    stack[depth++] = new Frame { FromObject = r.TokenType == JsonTokenType.StartObject && pending == Pending.From };
                    pending = Pending.None;
                    break;
                case JsonTokenType.EndObject:
                    var done = stack[--depth];
                    if (done.FromObject) stack[depth - 1].From = done.From;
                    else if (done.TypeDb && done.To != null) Record(done.To, done.From);
                    break;
                case JsonTokenType.EndArray:
                    depth--;
                    break;
                case JsonTokenType.String:
                    ref var top = ref stack[depth - 1];
                    if (pending == Pending.Type) top.TypeDb = r.ValueTextEquals("db"u8);
                    else if (pending == Pending.To) top.To = r.GetString();
                    else if (pending == Pending.InnerFrom || pending == Pending.From) top.From = r.GetString();
                    pending = Pending.None;
                    break;
                default:
                    pending = Pending.None;
                    break;
            }
        }
    }

    static void Record(string to, string formula)
    {
        var field = FormulaClassifier.FieldKey(to);
        if (field == null) return;
        if (!Sources.TryGetValue(field, out var s)) Sources[field] = s = new FieldSources();
        var key = FormulaClassifier.RelativeSourceKey(to, formula);
        if (key == null) s.Absolute++;
        else s.Relative[key] = s.Relative.GetValueOrDefault(key) + 1;
    }

    public static string TitleOf(string fieldKey) => FieldTitles.TryGetValue(fieldKey, out var t) ? t : null;

    public static string TableTitleOf(string table) => TableTitles.TryGetValue(table, out var t) ? t : null;
}
