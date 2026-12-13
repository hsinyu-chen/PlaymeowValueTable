using System.Collections.Generic;
using System.Linq;
using System.Text.Json;

namespace PlaymeowValueTable;

// Pinned cell paths in pin order, persisted per game install. A pin may outlive its cell. Main thread only.
public static class Pins
{
    const int FormatVersion = 1;

    static DataFile<SavedPins> _file;
    static List<string> _pins = new();

    public static IReadOnlyList<string> All => _pins;

    public static void Init(string path)
    {
        _file = new DataFile<SavedPins>(path, FormatVersion, Validated);
        _pins = _file.Load().Pins;
    }

    // Saved to disk first; an unchanged list is not saved.
    public static void Set(string path, bool on)
    {
        _file.CheckWritable();
        if (_pins.Contains(path) == on) return;
        var pins = on ? _pins.Append(path).ToList() : _pins.Where(p => p != path).ToList();
        _file.Save(new SavedPins { Pins = pins });
        _pins = pins;
    }

    static SavedPins Validated(SavedPins d)
    {
        var pins = d.Pins ?? new();
        if (pins.Contains(null)) throw new JsonException("pins holds null.");
        if (pins.Distinct().Count() != pins.Count) throw new JsonException("pins holds a path twice.");
        return new SavedPins { Pins = pins };
    }
}
