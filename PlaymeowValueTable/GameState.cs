using System.Collections.Generic;
using System.Globalization;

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
// and tracks the schema install / load / clear-all lifecycle that bypasses Db.Set.
public static class GameState
{
    public const string DbName = "db";

    public static bool Ready { get; private set; }
    public static int Epoch { get; private set; }
    static Dictionary<string, FieldInfo> _fields = new();
    static List<string> _tables = new();

    public static FieldInfo Field(string fieldKey) => _fields.TryGetValue(fieldKey, out var f) ? f : null;

    // The engine installed the db schema (title screen, new game) or loaded data into it; `by` names the hook.
    public static void OnLoaded(string by)
    {
        LoadSchema();
        Ready = _tables.Count > 0;
        Epoch++;
        Rules.ResetCarry();
        Plugin.Log.LogInfo($"{by}: {_tables.Count} db tables, ready={Ready}, epoch {Epoch}");
    }

    public static void OnCleared(string by)
    {
        Ready = false;
        Epoch++;
        Rules.ResetCarry();
        Plugin.Log.LogInfo($"{by}: db cleared, epoch {Epoch}");
    }

    static void LoadSchema()
    {
        var fields = new Dictionary<string, FieldInfo>();
        var tables = new List<string>();
        foreach (var t in EngineHost.Engine.Schema())
        {
            tables.Add(t.Table);
            foreach (var f in t.Fields) fields[f.Key] = f;
        }
        _fields = fields;
        _tables = tables;
    }

    public static string Get(string path) => EngineHost.Engine.Get(path);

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
            var list = EngineHost.Engine.Rows(table);
            if (list != null)
            {
                for (int i = 0; i < list.Count; i++)
                {
                    var cells = list[i];
                    foreach (var key in cells.Keys)
                        if (seen.Add(key)) fields.Add(new FieldInfo(table, key, null, null, null));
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
