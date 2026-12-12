using System.IO;
using BepInEx;
using BepInEx.Logging;
using BepInEx.Unity.IL2CPP;
using HarmonyLib;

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
        Titles.Init(Path.Combine(Paths.ConfigPath, MyPluginInfo.PLUGIN_GUID + ".titles.json"));

        Harmony.CreateAndPatchAll(typeof(Plugin).Assembly, MyPluginInfo.PLUGIN_GUID);
        AddComponent<MainThreadPump>();

        Log.LogMessage($"Value table pipe: {PipeServer.Start()}");
    }
}
