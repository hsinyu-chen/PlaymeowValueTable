using System.Collections.Generic;
using System.Linq;
using System.Text.Json;

namespace PlaymeowValueTable;

// Translations of the game's table, field and row titles, keyed by the original title verbatim (never trimmed: some
// titles carry surrounding spaces). A renamed original simply stops matching. Main thread only.
public static class Titles
{
    // Must match TITLE_MAX_LENGTH in the app's shared/titles.ts.
    public const int MaxLength = 200;

    const int FormatVersion = 1;

    static DataFile<SavedTitles> _file;
    static Dictionary<string, string> _titles = new();

    public static IReadOnlyDictionary<string, string> All => _titles;

    public static void Init(string path)
    {
        _file = new DataFile<SavedTitles>(path, FormatVersion, Validated);
        _titles = _file.Load().Titles;
    }

    // A null translation deletes the entry. Saved to disk first; a batch that changes nothing is not saved.
    public static void Merge(IReadOnlyDictionary<string, string> entries)
    {
        _file.CheckWritable();
        var titles = new Dictionary<string, string>(_titles);
        foreach (var (original, translation) in entries)
        {
            if (translation == null) titles.Remove(original);
            else titles[original] = translation;
        }
        if (titles.Count == _titles.Count && titles.All(kv => _titles.TryGetValue(kv.Key, out var t) && t == kv.Value)) return;
        _file.Save(new SavedTitles { Titles = titles });
        _titles = titles;
    }

    static SavedTitles Validated(SavedTitles d)
    {
        var titles = new Dictionary<string, string>();
        foreach (var (original, translation) in d.Titles ?? new())
        {
            if (original.Length == 0) throw new JsonException("names holds an empty original.");
            if (string.IsNullOrWhiteSpace(translation)) throw new JsonException($"names.{original} is null or blank.");
            titles[original] = translation.Trim();
        }
        return new SavedTitles { Titles = titles };
    }
}
