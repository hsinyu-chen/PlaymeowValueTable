using Newtonsoft.Json.Linq;
using Render.Models;

namespace PlaymeowValueTable.Engine;

public sealed class AssemblyCSharpEngine : TypedEngineBase
{
    protected override GameHook SetHook =>
        new(new GameMethod(typeof(Db), nameof(Db.Set), typeof(string), typeof(JToken), typeof(bool)), typeof(SetHandlers));

    // Db.Load calls LoadByApp here, and LoadByApp also replays CGs; hooking both would count a load twice.
    protected override GameHook LoadHook =>
        new(new GameMethod(typeof(Db), nameof(Db.LoadByApp), typeof(JToken), typeof(string)), typeof(LoadedHook));

    public override void Set(string path, string value) => Db.Set(path, new JValue(value), false);

    static class SetHandlers
    {
        static void Prefix(string path, ref JToken value, bool isCgPlaying, out SetState __state) =>
            __state = CommonEngine.BeforeSet(path, ref value, isCgPlaying);

        static void Postfix(SetState __state) => WriteHooks.AfterSet(__state);
    }
}
