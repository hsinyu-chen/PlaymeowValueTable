using System;
using System.Collections.Generic;

namespace PlaymeowValueTable;

// An exception escaping a hook is swallowed by the Il2CppInterop trampoline, which then skips the
// original method: the game's own write would silently vanish. Every hook body runs through here.
public static class Guard
{
    static readonly HashSet<string> Reported = new();

    public static T Run<T>(string site, Func<T> body, T fallback)
    {
        try { return body(); }
        catch (Exception e)
        {
            if (Reported.Add(site)) Plugin.Log.LogError($"{site} failed; later errors here are not logged: {e}");
            return fallback;
        }
    }

    public static void Run(string site, Action body) => Run<object>(site, () => { body(); return null; }, null);
}
