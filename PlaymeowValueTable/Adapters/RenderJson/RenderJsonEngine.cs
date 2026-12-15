using System.Collections.Generic;
using System.Linq;
using Newtonsoft.Json.Linq;
using Render;
using Render.Database;
using Render.Models;
using Render.Scenes;
using Render.Scenes.Jobs;
using Render.Scenes.Jobs.DbJob;

namespace PlaymeowValueTable.Engine;

// The family that keeps the db schema and each bind job's config as JObjects (DataAccessObject.GetSchema(),
// GeJob.jsonConfig) and the CG state on the App: its GeScene has no isCgPlaying.
public sealed class RenderJsonEngine : IEngine
{
    // The running App, captured when App.Init starts; null before that.
    static App _app;

    public IEnumerable<GameMethod> Calls => new[]
    {
        new GameMethod(typeof(Db), nameof(Db.GetDao), typeof(string), typeof(string)),
        new GameMethod(typeof(DataAccessObject), nameof(DataAccessObject.Get), typeof(JToken)),
        new GameMethod(typeof(DataAccessObject), nameof(DataAccessObject.GetSchema)),
        GameMethod.Getter(typeof(GeJob), nameof(GeJob.jsonConfig)),
        GameMethod.Getter(typeof(App), nameof(App.isCgPlaying)),
        new GameMethod(typeof(JObject), "get_Item", typeof(string)),
        new GameMethod(typeof(JArray), "get_Item", typeof(int)),
        GameMethod.Getter(typeof(JContainer), nameof(JContainer.Count)),
        GameMethod.Getter(typeof(JContainer), nameof(JContainer.First)),
        GameMethod.Getter(typeof(JToken), nameof(JToken.Next)),
        GameMethod.Getter(typeof(JToken), nameof(JToken.Type)),
        GameMethod.Getter(typeof(JProperty), nameof(JProperty.Name)),
        GameMethod.Getter(typeof(JProperty), nameof(JProperty.Value)),
    }.Concat(CommonEngine.Calls);

    public IEnumerable<GameHook> Hooks => new[]
    {
        new GameHook(new GameMethod(typeof(GeDbJob), nameof(GeDbJob.Execute), typeof(GeScene)), typeof(ExecuteHandlers)),
        new GameHook(new GameMethod(typeof(Db), nameof(Db.Init), typeof(JObject)), typeof(SchemaInstalledHook)),
        new GameHook(new GameMethod(typeof(App), nameof(App.Init)), typeof(AppInitHandlers)),
        new GameHook(new GameMethod(typeof(Db), nameof(Db.Set), typeof(string), typeof(JToken)), typeof(SetHandlers)),
        new GameHook(new GameMethod(typeof(Db), nameof(Db.Load), typeof(string)), typeof(LoadedHook)),
    };

    public string Get(string path) => CommonEngine.Get(path);

    public void Set(string path, string value) => Db.Set(path, new JValue(value));

    public List<TableSchema> Schema()
    {
        var tables = new List<TableSchema>();
        foreach (var table in Properties(DataAccessObject.GetSchema()))
        {
            var fields = new List<FieldInfo>();
            foreach (var field in Properties(Child(Child(table.Value, "items"), "properties")))
            {
                var p = field.Value.Cast<JObject>();
                fields.Add(new FieldInfo(table.Name, field.Name, p["type"]?.ToString(), p["minimum"]?.ToString(), p["maximum"]?.ToString()));
            }
            tables.Add(new TableSchema(table.Name, fields));
        }
        return tables;
    }

    // DataAccessObject.Get is the engine's live row array: cells are copied to strings and never mutated.
    public List<Dictionary<string, string>> Rows(string table)
    {
        var list = Db.GetDao(GameState.DbName, table)?.Get(null)?.TryCast<JArray>();
        if (list == null) return null;
        var rows = new List<Dictionary<string, string>>(list.Count);
        for (int i = 0; i < list.Count; i++)
        {
            var cells = new Dictionary<string, string>();
            foreach (var cell in Properties(list[i].Cast<JObject>())) cells[cell.Name] = cell.Value?.ToString();
            rows.Add(cells);
        }
        return rows;
    }

    static IEnumerable<JProperty> Properties(JObject o)
    {
        for (var t = o?.First; t != null; t = t.Next) yield return t.Cast<JProperty>();
    }

    static JObject Child(JToken o, string key) => o?.TryCast<JObject>()?[key]?.TryCast<JObject>();

    static bool CgPlaying => _app != null && _app.isCgPlaying;

    static class ExecuteHandlers
    {
        static void Prefix(GeDbJob __instance, out bool __state) =>
            __state = Guard.Run("GeDbJob.Execute prefix", () =>
            {
                WriteHooks.EnterJob(new JobConfig(__instance), CgPlaying);
                return true;
            }, false);

        static void Finalizer(bool __state)
        {
            if (__state) WriteHooks.ExitJob();
        }
    }

    // App.Init is LocalDb.Init's only caller and runs before the first Db.Init, so it marks the db cleared as
    // LocalDb.Init does in the other families.
    static class AppInitHandlers
    {
        static void Prefix(App __instance) => Guard.Run("App.Init prefix", () =>
        {
            _app = __instance;
            GameState.OnCleared("App.Init");
        });
    }

    static class SetHandlers
    {
        static void Prefix(string path, ref JToken value, out SetState __state) =>
            __state = CommonEngine.BeforeSet(path, ref value, Guard.Run("App.isCgPlaying", () => CgPlaying, false));

        static void Postfix(SetState __state) => WriteHooks.AfterSet(__state);
    }

    // Execute writes the expanded `to` (and, on its props path, `from.from`) back into jsonConfig before it writes,
    // so the config is read when the write arrives.
    sealed class JobConfig : IJobConfig
    {
        readonly GeDbJob _job;

        public JobConfig(GeDbJob job) => _job = job;

        public string To => _job.jsonConfig?["to"]?.ToString();

        public string Formula
        {
            get
            {
                var from = Child(_job.jsonConfig, "from")?["from"];
                return from != null && from.Type == JTokenType.String ? from.ToString() : null;
            }
        }
    }
}
