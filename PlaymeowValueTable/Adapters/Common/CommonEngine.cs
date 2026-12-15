using System.Collections.Generic;
using Newtonsoft.Json.Linq;
using Render.Models;

namespace PlaymeowValueTable.Engine;

// What every engine family's adapter shares; compiled into each adapter against that family's interop.
static class CommonEngine
{
    // The game members this file calls.
    public static IEnumerable<GameMethod> Calls => new[]
    {
        new GameMethod(typeof(Db), nameof(Db.Get), typeof(string), typeof(bool)),
        GameMethod.Constructor(typeof(JValue), typeof(string)),
        new GameMethod(typeof(Il2CppSystem.Object), nameof(Il2CppSystem.Object.ToString)),
    };

    public static string Get(string path) => Db.Get(path, false)?.ToString();

    // A locked cell's lock value replaces the value the game writes.
    public static SetState BeforeSet(string path, ref JToken value, bool isCgPlaying)
    {
        var state = WriteHooks.BeforeSet(path, isCgPlaying);
        if (state?.Lock != null) value = new JValue(state.Lock);
        return state;
    }
}
