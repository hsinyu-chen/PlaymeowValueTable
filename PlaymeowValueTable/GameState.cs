using System.Collections.Generic;
using System.Globalization;
using HarmonyLib;
using Render.Database;
using Render.Models;

namespace PlaymeowValueTable;

public sealed record FieldInfo(string Table, string Field, string Type, string Min, string Max)
{
    public string Key => Table + "." + Field;
    public bool Numeric => Type is "integer" or "number" or "float";
    public bool IsInteger => Type == "integer";
}

public sealed record RowValues(string Id, string Label, Dictionary<string, string> Cells);

public sealed record TableValues(string Table, List<FieldInfo> Fields, List<RowValues> Rows);

// Live game data is owned by the engine's DAO layer; this only reads it, on the main thread,
// and tracks the load / new-game / clear-all lifecycle that bypasses Db.Set.
public static class GameState
{
    public const string DbName = "db";

    public static bool Ready { get; private set; }
    public static int Epoch { get; private set; }
    static Dictionary<string, FieldInfo> _fields = new();
    static List<string> _tables = new();

    public static FieldInfo Field(string fieldKey) => _fields.TryGetValue(fieldKey, out var f) ? f : null;

    static void OnLoaded()
    {
        LoadSchema();
        Ready = _tables.Count > 0;
        Epoch++;
        Rules.ResetCarry();
    }

    static void OnCleared()
    {
        Ready = false;
        Epoch++;
        Rules.ResetCarry();
    }

    [HarmonyPatch(typeof(Db), nameof(Db.LoadByApp))]
    static class LoadByAppPatch { static void Postfix() => Guard.Run("LoadByApp postfix", OnLoaded); }

    [HarmonyPatch(typeof(Db), nameof(Db.Install))]
    static class InstallPatch { static void Postfix() => Guard.Run("Install postfix", OnLoaded); }

    [HarmonyPatch(typeof(LocalDb), nameof(LocalDb.Init))]
    static class LocalDbInitPatch { static void Prefix() => Guard.Run("LocalDb.Init prefix", OnCleared); }

    static void LoadSchema()
    {
        var fields = new Dictionary<string, FieldInfo>();
        var tables = new List<string>();
        var config = Db._dbConfig;
        if (config != null)
        {
            foreach (var kv in config)
            {
                tables.Add(kv.Key);
                var props = kv.Value.items.properties;
                if (props == null) continue;
                foreach (var p in props)
                {
                    var f = new FieldInfo(kv.Key, p.Key, p.Value.type, p.Value.minimum?.ToString(), p.Value.maximum?.ToString());
                    fields[f.Key] = f;
                }
            }
        }
        _fields = fields;
        _tables = tables;
    }

    public static string Get(string path) => Db.Get(path, false)?.ToString();

    // Snapshot of every row; values are copied to strings, the engine's live objects are never kept.
    public static List<TableValues> ReadAll()
    {
        var result = new List<TableValues>();
        if (!Ready) return result;
        foreach (var table in _tables)
        {
            var rows = new List<RowValues>();
            var fields = new List<FieldInfo>();
            var seen = new HashSet<string>();
            foreach (var f in _fields.Values)
                if (f.Table == table && seen.Add(f.Field)) fields.Add(f);
            var list = Db.GetDao(DbName, table)?.Get();
            if (list != null)
            {
                for (int i = 0; i < list.Count; i++)
                {
                    var row = list[i];
                    var cells = new Dictionary<string, string>();
                    foreach (var cell in row)
                    {
                        cells[cell.Key] = cell.Value?.ToString();
                        if (seen.Add(cell.Key)) fields.Add(new FieldInfo(table, cell.Key, null, null, null));
                    }
                    var id = cells.GetValueOrDefault("id") ?? i.ToString(CultureInfo.InvariantCulture);
                    var label = cells.GetValueOrDefault("title");
                    if (string.IsNullOrWhiteSpace(label)) label = cells.GetValueOrDefault("memo");
                    rows.Add(new RowValues(id, label, cells));
                }
            }
            result.Add(new TableValues(table, fields, rows));
        }
        return result;
    }

    public static bool TryNumber(string s, out double v) =>
        double.TryParse(s, NumberStyles.Float, CultureInfo.InvariantCulture, out v) && double.IsFinite(v);
}
