using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using HarmonyLib;

namespace PlaymeowValueTable;

public sealed record EngineStatus(bool Supported, string Family, string Reason, IReadOnlyList<string> Missing)
{
    public static EngineStatus Unsupported(string family, string reason, IReadOnlyList<string> missing = null) =>
        new(false, family, reason, missing ?? Array.Empty<string>());

    // The reason with the missing members, for the log and the engine-unsupported error.
    public string Text => Missing.Count == 0 ? Reason : $"{Reason} Missing: {string.Join("; ", Missing)}";
}

// Picks the game's engine family and patches the game, all or nothing: every method the adapter and core need is
// resolved first, and only when all of them resolve is anything patched. A game that is not supported is not patched
// at all; the pipe still answers hello and state, which says why.
public static class EngineHost
{
    const string DbType = "Render.Models.Db";

    // The assembly that holds Render.Models.Db names the family. A new family is one adapter build and one entry.
    static readonly (string DbAssembly, string Adapter, string Type)[] Registry =
    {
        ("Assembly-CSharp", "PlaymeowValueTable.Engine.AssemblyCSharp", "PlaymeowValueTable.Engine.AssemblyCSharpEngine"),
        ("Render", "PlaymeowValueTable.Engine.Render", "PlaymeowValueTable.Engine.RenderEngine"),
    };

    // Null unless the game is supported and patched.
    public static IEngine Engine { get; private set; }
    public static EngineStatus Status { get; private set; } = EngineStatus.Unsupported(null, "The engine has not been checked yet.");

    public static EngineStatus Start(Harmony harmony, string adapterDir, IEnumerable<GameHook> coreHooks)
    {
        var (family, engine, reason) = Select(adapterDir);
        Status = engine == null ? EngineStatus.Unsupported(family, reason) : Install(harmony, family, engine, coreHooks);
        return Status;
    }

    internal static (string Family, IEngine Engine, string Reason) Select(string adapterDir)
    {
        var db = AppDomain.CurrentDomain.GetAssemblies().Select(a => a.GetType(DbType, false)).FirstOrDefault(t => t != null);
        if (db == null) return (null, null, $"{DbType} was not found in any loaded assembly.");
        var family = db.Assembly.GetName().Name;
        var entry = Registry.FirstOrDefault(e => e.DbAssembly == family);
        if (entry.Adapter == null) return (family, null, $"Unknown engine family: {DbType} is in {family}.");
        try
        {
            var asm = Assembly.LoadFrom(Path.Combine(adapterDir, entry.Adapter + ".dll"));
            var engine = (IEngine)Activator.CreateInstance(asm.GetType(entry.Type, true));
            return (family, engine, null);
        }
        catch (Exception e)
        {
            return (family, null, $"The adapter {entry.Adapter}.dll could not be loaded: {e.GetType().Name}: {e.Message}");
        }
    }

    sealed record Patch(MethodBase Target, MethodInfo Prefix, MethodInfo Postfix, MethodInfo Finalizer);

    internal static EngineStatus Install(Harmony harmony, string family, IEngine engine, IEnumerable<GameHook> coreHooks)
    {
        var patches = new List<Patch>();
        var missing = new List<string>();
        try
        {
            foreach (var call in engine.Calls)
                if (Resolve(call) == null) missing.Add(call.ToString());
            foreach (var hook in coreHooks.Concat(engine.Hooks))
            {
                var target = Resolve(hook.Target);
                if (target == null) missing.Add(hook.Target.ToString());
                else patches.Add(new Patch(target, Handler(hook, "Prefix"), Handler(hook, "Postfix"), Handler(hook, "Finalizer")));
            }
        }
        catch (Exception e)
        {
            // A type the adapter names that this game lacks fails to load when the adapter lists its methods.
            return EngineStatus.Unsupported(family, $"A game type is missing: {e.GetType().Name}: {e.Message}");
        }
        if (missing.Count > 0) return EngineStatus.Unsupported(family, "Game methods are missing.", missing);
        try
        {
            foreach (var p in patches)
                harmony.Patch(p.Target, prefix: AsHarmony(p.Prefix), postfix: AsHarmony(p.Postfix), finalizer: AsHarmony(p.Finalizer));
        }
        catch (Exception e)
        {
            Plugin.Log.LogError($"Patching failed; removing every patch: {e}");
            try { harmony.UnpatchSelf(); }
            catch (Exception u) { Plugin.Log.LogError($"Removing the patches failed: {u}"); }
            return EngineStatus.Unsupported(family, $"Patching failed: {e.GetType().Name}: {e.Message}");
        }
        Engine = engine;
        return new EngineStatus(true, family, null, Array.Empty<string>());
    }

    static MethodBase Resolve(GameMethod m) =>
        m.IsConstructor ? AccessTools.DeclaredConstructor(m.Type, m.Parameters) : AccessTools.DeclaredMethod(m.Type, m.Name, m.Parameters);

    static MethodInfo Handler(GameHook hook, string name) =>
        hook.Handlers.GetMethod(name, BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly);

    static HarmonyMethod AsHarmony(MethodInfo m) => m == null ? null : new HarmonyMethod(m);
}
