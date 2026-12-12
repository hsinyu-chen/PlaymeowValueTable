using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text.Encodings.Web;
using System.Text.Json;

namespace PlaymeowValueTable;

public sealed class SavedData
{
    public Dictionary<string, Rule> Rules { get; set; } = new();
    // Script source by field key.
    public Dictionary<string, string> Scripts { get; set; } = new();
    public Dictionary<string, string> Locks { get; set; } = new();
}

// One game's multipliers, scripts and locks as JSON in BepInEx\config.
public static class DataFile
{
    static readonly JsonSerializerOptions Json = new()
    {
        Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = true,
    };

    // A missing file is empty. A file that does not parse is moved aside and the plugin starts empty.
    public static SavedData Load(string path)
    {
        if (!File.Exists(path)) return new SavedData();
        var text = File.ReadAllText(path);
        try
        {
            return Clean(JsonSerializer.Deserialize<SavedData>(text, Json) ?? throw new JsonException("the file holds null"));
        }
        catch (JsonException e)
        {
            var bad = path + ".bad-" + DateTime.Now.ToString("yyyyMMdd-HHmmss", CultureInfo.InvariantCulture);
            try
            {
                File.Move(path, bad);
                Plugin.Log.LogError($"{path} is not valid JSON ({e.Message}); moved it to {bad} and starting empty.");
            }
            catch (Exception move)
            {
                Plugin.Log.LogError($"{path} is not valid JSON ({e.Message}) and could not be moved aside ({move.Message}); starting empty, the next change overwrites it.");
            }
            return new SavedData();
        }
    }

    static SavedData Clean(SavedData d)
    {
        var rules = new Dictionary<string, Rule>();
        foreach (var (field, rule) in d.Rules ?? new())
        {
            if (rule == null || rule.IsEmpty) continue;
            rule.Excluded ??= new();
            rules[field] = rule;
        }
        return new SavedData
        {
            Rules = rules,
            Scripts = (d.Scripts ?? new()).Where(kv => !string.IsNullOrWhiteSpace(kv.Value)).ToDictionary(kv => kv.Key, kv => kv.Value.Trim()),
            Locks = (d.Locks ?? new()).Where(kv => kv.Value != null).ToDictionary(kv => kv.Key, kv => kv.Value),
        };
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
