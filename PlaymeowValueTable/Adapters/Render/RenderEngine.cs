using Newtonsoft.Json.Linq;
using Render.Models;

namespace PlaymeowValueTable.Engine;

public sealed class RenderEngine : TypedEngineBase
{
    protected override GameHook SetHook =>
        new(new GameMethod(typeof(Db), nameof(Db.Set), typeof(string), typeof(JToken)), typeof(SetHandlers));

    protected override GameHook LoadHook =>
        new(new GameMethod(typeof(Db), nameof(Db.Load), typeof(string)), typeof(LoadedHook));

    public override void Set(string path, string value) => Db.Set(path, new JValue(value));

    static class SetHandlers
    {
        // This family's Set takes no isCgPlaying; the running bind job's scene has it.
        static void Prefix(string path, ref JToken value, out SetState __state) =>
            __state = CommonEngine.BeforeSet(path, ref value, WriteHooks.JobCgPlaying);

        static void Postfix(SetState __state) => WriteHooks.AfterSet(__state);
    }
}
