using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace PlaymeowValueTable;

// Every data file's top level. STJ ignores unknown members, so each level collects them in Unknown and Load rejects any.
public abstract class SavedFile
{
    [JsonPropertyOrder(-1)] public int? Version { get; set; }
    [JsonExtensionData] public Dictionary<string, JsonElement> Unknown { get; set; }
}

// Transforms and locks.
public sealed class SavedData : SavedFile
{
    public Dictionary<string, SavedTransform> Transforms { get; set; }
    public Dictionary<string, string> Locks { get; set; }
}

// Exactly one of Multiplier and Script is set; STJ 6 has no polymorphism, so the entry is flat. Enabled is written only as
// false, so an enabled entry reads the same as in format 1.
public sealed class SavedTransform
{
    public HashSet<string> Excluded { get; set; }
    public SavedMultiplier Multiplier { get; set; }
    public string Script { get; set; }
    public bool? Enabled { get; set; }
    [JsonExtensionData] public Dictionary<string, JsonElement> Unknown { get; set; }
}

public sealed class SavedMultiplier
{
    public double? Inc { get; set; }
    public double? Dec { get; set; }
    [JsonExtensionData] public Dictionary<string, JsonElement> Unknown { get; set; }
}

// Pinned cell paths in pin order.
public sealed class SavedPins : SavedFile
{
    public List<string> Pins { get; set; }
}

// Value table translations: original title → translation, saved under "names".
public sealed class SavedTitles : SavedFile
{
    [JsonPropertyName("names")] public Dictionary<string, string> Titles { get; set; }
}

// A change to a data file that a newer version of the mod wrote; Api answers it with 409 data-file-newer.
public sealed class DataFileNewerException : Exception
{
    public DataFileNewerException(string message) : base(message) { }
}

// One of the game's data files in BepInEx\config, plus what all of them share: the revision. Main thread only.
public abstract class DataFile
{
    static readonly List<DataFile> Files = new();

    // Bumped by every saved change to any data file, from any client.
    public static int Revision { get; private set; }

    // Files a newer version of the mod wrote: nothing was loaded from them and every change to them is refused.
    public static IEnumerable<DataFile> Newer => Files.Where(f => f.NewerVersion != null);

    protected DataFile(string path, int formatVersion)
    {
        Path = path;
        FormatVersion = formatVersion;
        Files.Add(this);
    }

    public string Path { get; }
    public string Name => System.IO.Path.GetFileName(Path);
    // The format this store writes. It reads every format up to it, each a subset of the next; a file without "version" is format 1.
    public int FormatVersion { get; }
    public int? NewerVersion { get; protected set; }

    public void CheckWritable()
    {
        if (NewerVersion != null)
            throw new DataFileNewerException($"{Name} was written by a newer version of the mod (format {NewerVersion}; this version reads {FormatVersion}), so this version does not change it.");
    }

    protected static void Saved() => Revision++;

    public static void RejectUnknown(Dictionary<string, JsonElement> unknown, string at)
    {
        if (unknown?.Count > 0) throw new JsonException($"{at} has keys this version does not read: {string.Join(", ", unknown.Keys)}.");
    }
}

public sealed class DataFile<T> : DataFile where T : SavedFile, new()
{
    static readonly JsonSerializerOptions Json = new()
    {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        WriteIndented = true,
    };

    // Checks what the serializer cannot and fills in empty members; throws JsonException for anything this version does not read.
    readonly Func<T, T> _validate;

    public DataFile(string path, int formatVersion, Func<T, T> validate) : base(path, formatVersion) => _validate = validate;

    // A missing file is empty. A newer file is left alone and loads as empty. A file that does not parse or holds anything
    // this version does not understand is moved aside and loads as empty.
    public T Load()
    {
        if (!File.Exists(Path)) return Empty();
        var text = File.ReadAllText(Path);
        try
        {
            if (NewerFormat(text) is { } newer)
            {
                NewerVersion = newer;
                Plugin.Log.LogError($"{Path} was written by a newer version of the mod (format {newer}; this version reads {FormatVersion}). Nothing is loaded from it, it is left as it is, and changes to it are refused.");
                return Empty();
            }
            var data = JsonSerializer.Deserialize<T>(text, Json) ?? throw new JsonException("the file holds null");
            RejectUnknown(data.Unknown, "the file");
            if (data.Version < 1) throw new JsonException($"\"version\" {data.Version} is not a format version.");
            return _validate(data);
        }
        catch (JsonException e)
        {
            var bad = Path + ".bad-" + DateTime.Now.ToString("yyyyMMdd-HHmmss", CultureInfo.InvariantCulture);
            try
            {
                File.Move(Path, bad);
                Plugin.Log.LogError($"{Path} could not be read ({e.Message}); moved it to {bad} and starting empty.");
            }
            catch (Exception move)
            {
                Plugin.Log.LogError($"{Path} could not be read ({e.Message}) and could not be moved aside ({move.Message}); starting empty, the next change overwrites it.");
            }
            return Empty();
        }
    }

    T Empty() => _validate(new T());

    // The top-level "version" when it is an integer above FormatVersion; anything else is left to the strict read.
    int? NewerFormat(string text)
    {
        using var doc = JsonDocument.Parse(text);
        return doc.RootElement.ValueKind == JsonValueKind.Object && doc.RootElement.TryGetProperty("version", out var v)
            && v.ValueKind == JsonValueKind.Number && v.TryGetInt32(out var n) && n > FormatVersion ? n : null;
    }

    // Written to a temp file, flushed to disk, then moved over the target, so a crash leaves the old or the new file.
    public void Save(T data)
    {
        CheckWritable();
        data.Version = FormatVersion;
        var tmp = Path + ".tmp";
        using (var stream = new FileStream(tmp, FileMode.Create, FileAccess.Write, FileShare.None))
        {
            JsonSerializer.Serialize(stream, data, Json);
            stream.Flush(true);
        }
        File.Move(tmp, Path, true);
        Saved();
    }
}
