// MSBuild inline tasks (Families.targets) over Adapters\families.json; compiled by RoslynCodeTaskFactory, not by any
// project.
using System.IO;
using System.Linq;
using System.Reflection.Metadata;
using System.Reflection.PortableExecutable;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using Microsoft.Build.Framework;
using Microsoft.Build.Utilities;

[DataContract]
public class EngineFamily
{
    [DataMember(Name = "id")] public string Id;
    [DataMember(Name = "dbAssembly")] public string DbAssembly;
    [DataMember(Name = "marker")] public string Marker;

    // DataContractJsonSerializer matches keys case-sensitively: a misspelt key leaves its field null, which fails here.
    public static EngineFamily[] Read(string path, TaskLoggingHelper log)
    {
        EngineFamily[] families;
        using (var s = File.OpenRead(path)) families = (EngineFamily[])new DataContractJsonSerializer(typeof(EngineFamily[])).ReadObject(s);
        for (int i = 0; i < families.Length; i++)
        {
            var f = families[i];
            if (string.IsNullOrEmpty(f.Id) || string.IsNullOrEmpty(f.DbAssembly) || string.IsNullOrEmpty(f.Marker))
                log.LogError($"{path}: entry {i} needs \"id\", \"dbAssembly\" and \"marker\", spelt exactly so.");
        }
        return log.HasLoggedErrors ? null : families;
    }
}

// Every family's db assembly, once each.
public class ReadEngineFamilies : Task
{
    [Required] public string Registry { get; set; }
    [Output] public string[] DbAssemblies { get; set; }

    public override bool Execute()
    {
        var families = EngineFamily.Read(Registry, Log);
        if (families == null) return false;
        DbAssemblies = families.Select(f => f.DbAssembly).Distinct().ToArray();
        return true;
    }
}

// Fails the build unless InteropDir\<dbAssembly>.dll of family Id defines the family's marker type.
public class CheckFamilyInterop : Task
{
    [Required] public string Registry { get; set; }
    [Required] public string Id { get; set; }
    public string InteropDir { get; set; }

    public override bool Execute()
    {
        var families = EngineFamily.Read(Registry, Log);
        if (families == null) return false;
        var family = families.FirstOrDefault(f => f.Id == Id);
        if (family == null)
        {
            Log.LogError($"{Registry} has no engine family \"{Id}\", the id this adapter project's name gives.");
            return false;
        }
        var property = Id + "InteropDir";
        var dll = Path.Combine(InteropDir ?? "", family.DbAssembly + ".dll");
        if (string.IsNullOrEmpty(InteropDir) || !File.Exists(dll) || !Defines(dll, family.Marker))
            Log.LogError($"{property} is not set or holds no {family.DbAssembly}.dll with the type {family.Marker} ({property}='{InteropDir}'). Pass -p:{property}=<game>\\BepInEx\\interop of a game in the {Id} engine family; BepInEx generates that folder on the game's first run.");
        return !Log.HasLoggedErrors;
    }

    static bool Defines(string dll, string fullName)
    {
        using (var fs = File.OpenRead(dll))
        using (var pe = new PEReader(fs))
        {
            var md = pe.GetMetadataReader();
            return md.TypeDefinitions.Any(h =>
            {
                var t = md.GetTypeDefinition(h);
                return md.GetString(t.Namespace) + "." + md.GetString(t.Name) == fullName;
            });
        }
    }
}
