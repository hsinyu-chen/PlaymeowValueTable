using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text.Encodings.Web;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace PlaymeowValueTable;

// The file's shape. STJ ignores unknown members, so each level collects them in Unknown and Load rejects any.
public sealed class SavedData
{
    public Dictionary<string, SavedTransform> Transforms { get; set; }
    public Dictionary<string, string> Locks { get; set; }
    [JsonExtensionData] public Dictionary<string, JsonElement> Unknown { get; set; }
}

// Exactly one of Multiplier and Script is set; STJ 6 has no polymorphism, so the entry is flat.
public sealed class SavedTransform
{
    public HashSet<string> Excluded { get; set; }
    public SavedMultiplier Multiplier { get; set; }
    public string Script { get; set; }
    [JsonExtensionData] public Dictionary<string, JsonElement> Unknown { get; set; }
}

public sealed class SavedMultiplier
{
    public double? Inc { get; set; }
    public double? Dec { get; set; }
    [JsonExtensionData] public Dictionary<string, JsonElement> Unknown { get; set; }
}

// One game's transforms and locks as JSON in BepInEx\config.
public static class DataFile
{
    static readonly JsonSerializerOptions Json = new()
    {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        WriteIndented = true,
    };

    // A missing file is empty. A file that does not parse or holds anything this version does not understand
    // is moved aside and the plugin starts empty.
    public static SavedData Load(string path)
    {
        if (!File.Exists(path)) return Empty();
        var text = File.ReadAllText(path);
        try
        {
            return Validated(JsonSerializer.Deserialize<SavedData>(text, Json) ?? throw new JsonException("the file holds null"));
        }
        catch (JsonException e)
        {
            var bad = path + ".bad-" + DateTime.Now.ToString("yyyyMMdd-HHmmss", CultureInfo.InvariantCulture);
            try
            {
                File.Move(path, bad);
                Plugin.Log.LogError($"{path} could not be read ({e.Message}); moved it to {bad} and starting empty.");
            }
            catch (Exception move)
            {
                Plugin.Log.LogError($"{path} could not be read ({e.Message}) and could not be moved aside ({move.Message}); starting empty, the next change overwrites it.");
            }
            return Empty();
        }
    }

    static SavedData Empty() => new() { Transforms = new(), Locks = new() };

    static SavedData Validated(SavedData d)
    {
        RejectUnknown(d.Unknown, "the file");
        var transforms = new Dictionary<string, SavedTransform>();
        foreach (var (field, t) in d.Transforms ?? new())
        {
            var at = $"transforms.{field}";
            if (t == null) throw new JsonException($"{at} is null.");
            RejectUnknown(t.Unknown, at);
            if (t.Multiplier != null) RejectUnknown(t.Multiplier.Unknown, at + ".multiplier");
            if ((t.Multiplier != null) == (t.Script != null))
                throw new JsonException($"{at} must have exactly one of \"multiplier\" and \"script\".");
            if (t.Script != null && string.IsNullOrWhiteSpace(t.Script)) throw new JsonException($"{at}.script is blank.");
            if (t.Excluded?.Contains(null) == true) throw new JsonException($"{at}.excluded holds null.");
            transforms[field] = new SavedTransform { Excluded = t.Excluded ?? new(), Multiplier = t.Multiplier, Script = t.Script?.Trim() };
        }
        var locks = d.Locks ?? new();
        foreach (var (path, value) in locks)
            if (value == null) throw new JsonException($"locks.{path} is null.");
        return new SavedData { Transforms = transforms, Locks = locks };
    }

    static void RejectUnknown(Dictionary<string, JsonElement> unknown, string at)
    {
        if (unknown?.Count > 0) throw new JsonException($"{at} has keys this version does not read: {string.Join(", ", unknown.Keys)}.");
    }

    // Written to a temp file, flushed to disk, then moved over the target, so a crash leaves the old or the new file.
    public static void Save(string path, SavedData data)
    {
        var tmp = path + ".tmp";
        using (var stream = new FileStream(tmp, FileMode.Create, FileAccess.Write, FileShare.None))
        {
            JsonSerializer.Serialize(stream, data, Json);
            stream.Flush(true);
        }
        File.Move(tmp, path, true);
    }
}
