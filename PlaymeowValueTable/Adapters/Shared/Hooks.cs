using Newtonsoft.Json.Linq;
using Render.Scenes;
using Render.Scenes.Jobs.DbJob;

namespace PlaymeowValueTable.Engine;

// GeDbJob.Execute is only reached through the vtable; the detour on its own native body still runs for every bind job.
static class ExecuteHook
{
    static void Prefix(GeDbJob __instance, GeScene scene, out bool __state) =>
        __state = Guard.Run("GeDbJob.Execute prefix", () =>
        {
            WriteHooks.EnterJob(new JobConfig(__instance), scene.isCgPlaying);
            return true;
        }, false);

    static void Finalizer(bool __state)
    {
        if (__state) WriteHooks.ExitJob();
    }
}

// Each read boxes a fresh copy of the job's config, so it sees what Execute has written back by then.
sealed class JobConfig : IJobConfig
{
    readonly GeDbJob _job;

    public JobConfig(GeDbJob job) => _job = job;

    public string To => _job.jobConfig.to;

    public string Formula
    {
        get
        {
            var from = _job.jobConfig.from?.from;
            return from != null && from.Type == JTokenType.String ? from.ToString() : null;
        }
    }
}

// Db.Init installs the schema: on the title screen and for a new game, in every family (Db.Install is inlined in some).
static class SchemaInstalledHook
{
    static void Postfix() => Guard.Run("Db.Init postfix", () => GameState.OnLoaded("Db.Init"));
}

static class LoadedHook
{
    static void Postfix() => Guard.Run("Db load postfix", () => GameState.OnLoaded("Db load"));
}

static class ClearedHook
{
    static void Prefix() => Guard.Run("LocalDb.Init prefix", () => GameState.OnCleared("LocalDb.Init"));
}
