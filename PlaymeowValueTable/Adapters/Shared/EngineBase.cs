using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using Render.Database;
using Render.Models;
using Render.Scenes;
using Render.Scenes.Jobs;
using Render.Scenes.Jobs.DbJob;
using Render.Structs.Game;
using Il2CppCollections = Il2CppSystem.Collections.Generic;
using RowList = Il2CppSystem.Collections.Generic.List<Il2CppSystem.Collections.Generic.Dictionary<string, Newtonsoft.Json.Linq.JToken>>;
using SchemaConfig = Il2CppSystem.Collections.Generic.Dictionary<string, Render.Structs.Game.DbSchema>;

namespace PlaymeowValueTable.Engine;

// What every engine family shares; compiled into each adapter against that family's interop. A family adds its own
// Db.Set and load hook.
public abstract class EngineBase : IEngine
{
    public IEnumerable<GameMethod> Calls => new[]
    {
        new GameMethod(typeof(Db), nameof(Db.Get), typeof(string), typeof(bool)),
        new GameMethod(typeof(Db), nameof(Db.GetDao), typeof(string), typeof(string)),
        GameMethod.Getter(typeof(Db), nameof(Db._dbConfig)),
        new GameMethod(typeof(DataAccessObject), nameof(DataAccessObject.Get)),
        GameMethod.Getter(typeof(DbSchema), nameof(DbSchema.items)),
        GameMethod.Getter(typeof(DbSchemaItems), nameof(DbSchemaItems.properties)),
        GameMethod.Getter(typeof(DbSchemaProperty), nameof(DbSchemaProperty.type)),
        GameMethod.Getter(typeof(DbSchemaProperty), nameof(DbSchemaProperty.minimum)),
        GameMethod.Getter(typeof(DbSchemaProperty), nameof(DbSchemaProperty.maximum)),
        GameMethod.Getter(typeof(GeJob), nameof(GeJob.jobConfig)),
        GameMethod.Getter(typeof(Job), nameof(Job.to)),
        GameMethod.Getter(typeof(Job), nameof(Job.from)),
        GameMethod.Getter(typeof(JobFrom), nameof(JobFrom.from)),
        GameMethod.Getter(typeof(GeScene), nameof(GeScene.isCgPlaying)),
        GameMethod.Getter(typeof(JToken), nameof(JToken.Type)),
        GameMethod.Constructor(typeof(JValue), typeof(string)),
        new GameMethod(typeof(Il2CppSystem.Object), nameof(Il2CppSystem.Object.ToString)),
        GameMethod.Getter(typeof(RowList), nameof(RowList.Count)),
        new GameMethod(typeof(RowList), "get_Item", typeof(int)),
    }.Concat(Enumeration<string, DbSchema>()).Concat(Enumeration<string, DbSchemaProperty>()).Concat(Enumeration<string, JToken>());

    // What a foreach over an Il2Cpp dictionary calls.
    static IEnumerable<GameMethod> Enumeration<TKey, TValue>() => new[]
    {
        new GameMethod(typeof(Il2CppCollections.Dictionary<TKey, TValue>), nameof(Il2CppCollections.Dictionary<TKey, TValue>.GetEnumerator)),
        new GameMethod(typeof(Il2CppCollections.Dictionary<TKey, TValue>.Enumerator), nameof(Il2CppCollections.Dictionary<TKey, TValue>.Enumerator.MoveNext)),
        GameMethod.Getter(typeof(Il2CppCollections.Dictionary<TKey, TValue>.Enumerator), nameof(Il2CppCollections.Dictionary<TKey, TValue>.Enumerator.Current)),
        GameMethod.Getter(typeof(Il2CppCollections.KeyValuePair<TKey, TValue>), nameof(Il2CppCollections.KeyValuePair<TKey, TValue>.Key)),
        GameMethod.Getter(typeof(Il2CppCollections.KeyValuePair<TKey, TValue>), nameof(Il2CppCollections.KeyValuePair<TKey, TValue>.Value)),
    };

    public IEnumerable<GameHook> Hooks => new[]
    {
        new GameHook(new GameMethod(typeof(GeDbJob), nameof(GeDbJob.Execute), typeof(GeScene)), typeof(ExecuteHook)),
        new GameHook(new GameMethod(typeof(Db), nameof(Db.Init), typeof(SchemaConfig)), typeof(SchemaInstalledHook)),
        new GameHook(new GameMethod(typeof(LocalDb), nameof(LocalDb.Init), typeof(string)), typeof(ClearedHook)),
        SetHook,
        LoadHook,
    };

    // Db.Set with this family's parameters.
    protected abstract GameHook SetHook { get; }

    // This family's load of save data into the db.
    protected abstract GameHook LoadHook { get; }

    public string Get(string path) => Db.Get(path, false)?.ToString();

    public abstract void Set(string path, string value);

    public List<TableSchema> Schema()
    {
        var tables = new List<TableSchema>();
        var config = Db._dbConfig;
        if (config == null) return tables;
        foreach (var kv in config)
        {
            var fields = new List<FieldInfo>();
            var props = kv.Value.items.properties;
            if (props != null)
                foreach (var p in props)
                    fields.Add(new FieldInfo(kv.Key, p.Key, p.Value.type, p.Value.minimum?.ToString(), p.Value.maximum?.ToString()));
            tables.Add(new TableSchema(kv.Key, fields));
        }
        return tables;
    }

    // Db.GetDao(...).Get() is the engine's live row list: cells are copied to strings and never mutated.
    public List<Dictionary<string, string>> Rows(string table)
    {
        var list = Db.GetDao(GameState.DbName, table)?.Get();
        if (list == null) return null;
        var rows = new List<Dictionary<string, string>>(list.Count);
        for (int i = 0; i < list.Count; i++)
        {
            var cells = new Dictionary<string, string>();
            foreach (var cell in list[i]) cells[cell.Key] = cell.Value?.ToString();
            rows.Add(cells);
        }
        return rows;
    }

    // A locked cell's lock value replaces the value the game writes.
    protected static SetState BeforeSet(string path, ref JToken value, bool isCgPlaying)
    {
        var state = WriteHooks.BeforeSet(path, isCgPlaying);
        if (state?.Lock != null) value = new JValue(state.Lock);
        return state;
    }
}
