using System.IO;
using BepInEx;
using BepInEx.Logging;
using BepInEx.Unity.IL2CPP;
using HarmonyLib;
using UnityEngine;

namespace PlaymeowValueTable;

[BepInPlugin(MyPluginInfo.PLUGIN_GUID, MyPluginInfo.PLUGIN_NAME, MyPluginInfo.PLUGIN_VERSION)]
public class Plugin : BasePlugin
{
    internal static new ManualLogSource Log;

    public override void Load()
    {
        Log = base.Log;
        Rules.Init(Path.Combine(Paths.ConfigPath, MyPluginInfo.PLUGIN_GUID + ".data.json"));
        Pins.Init(Path.Combine(Paths.ConfigPath, MyPluginInfo.PLUGIN_GUID + ".pins.json"));
        Titles.Init(Path.Combine(Paths.ConfigPath, MyPluginInfo.PLUGIN_GUID + ".names.json"));

        var engine = EngineHost.Start(new Harmony(MyPluginInfo.PLUGIN_GUID), Path.GetDirectoryName(typeof(Plugin).Assembly.Location), new[] { GameJson.Hook });
        if (engine.Supported)
        {
            Log.LogMessage($"Engine family {engine.Family}, adapter {EngineHost.Engine.GetType().Assembly.GetName().Name}: every hook is patched.");
            // Requests run on the main thread; a game that pauses unfocused could not answer the app it lost the focus to.
            Application.runInBackground = true;
        }
        else Log.LogError($"This game's engine is not supported, so nothing is patched. Family: {engine.Family ?? "none"}. {engine.Text}");
        AddComponent<MainThreadPump>();

        Api.Start();
        Log.LogMessage($"Value table pipe: {PipeServer.Start()}");
    }
}
