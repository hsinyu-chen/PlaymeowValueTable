using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;

namespace PlaymeowValueTable;

// Per-game transforms and locks, persisted in the plugin's data file. Main thread only.
// Every saved change bumps DataFile.Revision; a script's run errors are status, not settings, and do not bump it.
// A transform is keyed by its field "<table>.<field>" (every row) or by one cell "db.<table>.<field>.<row>"; a cell's
// own enabled transform replaces its field's for that cell.
public static class Rules
{
    // Format 2 adds a transform's "enabled": a format 1 reader leaves a format 2 file untouched instead of moving it aside.
    const int FormatVersion = 2;

    static DataFile<SavedData> _file;
    static Dictionary<string, Transform> _transforms = new();
    static Dictionary<string, string> _locks = new();
    static readonly Dictionary<string, double> Carry = new();

    public static IReadOnlyDictionary<string, Transform> All => _transforms;
    public static IReadOnlyDictionary<string, string> Locks => _locks;

    public static void Init(string dataPath)
    {
        _file = new DataFile<SavedData>(dataPath, FormatVersion, Validated);
        var data = _file.Load();
        var transforms = new Dictionary<string, Transform>();
        foreach (var (key, saved) in data.Transforms)
        {
            IEffect effect;
            if (saved.Script != null)
            {
                var compiled = ScriptCompiler.Compile(saved.Script);
                if (compiled.Status != CompileStatus.Ok) Plugin.Log.LogError($"Script for {key} is inactive: {compiled.Message}");
                effect = new Script(key, saved.Script, compiled);
            }
            else effect = new Multiplier(saved.Multiplier.Inc, saved.Multiplier.Dec);
            transforms[key] = new Transform(saved.Excluded, effect, saved.Enabled != false);
        }
        _transforms = transforms;
        _locks = data.Locks;
    }

    // A transform key's two shapes, every part non-empty.
    public static bool IsFieldKey(string key) => Parts(key) is { Length: 2 };

    public static bool IsCellPath(string key) => Parts(key) is { Length: 4 } p && p[0] == GameState.DbName;

    static string[] Parts(string key)
    {
        var parts = key?.Split('.');
        return parts == null || parts.Any(p => p.Length == 0) ? null : parts;
    }

    // The transform for a job's write to a cell: the cell's own, else its field's; a disabled one counts as absent.
    public static Transform TransformFor(string path) => EnabledTransform(path) ?? EnabledTransform(FormulaClassifier.FieldKey(path));

    static Transform EnabledTransform(string key) => _transforms.GetValueOrDefault(key) is { Enabled: true } t ? t : null;

    // Every change is saved to disk first; memory changes only after the save succeeded. null removes the key's transform.
    public static void Put(string key, Transform transform)
    {
        _file.CheckWritable();
        if (transform == null && !_transforms.ContainsKey(key)) return;
        var transforms = new Dictionary<string, Transform>(_transforms);
        if (transform == null) transforms.Remove(key);
        else transforms[key] = transform;
        Save(transforms, _locks);
        _transforms = transforms;
        if (IsCellPath(key)) ClearCarry(key);
        else ClearFieldCarry(key);
    }

    // Switches the key's transform on or off, as a change of the key's transform; false when the key has none. The effect
    // instance carries over, so a script keeps its compiled delegate and run counters.
    public static bool SetEnabled(string key, bool enabled)
    {
        _file.CheckWritable();
        if (!_transforms.TryGetValue(key, out var t)) return false;
        if (t.Enabled != enabled) Put(key, new Transform(t.Excluded, t.Effect, enabled));
        return true;
    }

    public static bool TryGetLock(string path, out string value) => _locks.TryGetValue(path, out value);

    public static void SetLock(string path, string value)
    {
        var locks = new Dictionary<string, string>(_locks);
        if (value == null) locks.Remove(path);
        else locks[path] = value;
        Save(_transforms, locks);
        _locks = locks;
    }

    static void Save(Dictionary<string, Transform> transforms, Dictionary<string, string> locks) =>
        _file.Save(new SavedData
        {
            Transforms = transforms.ToDictionary(kv => kv.Key, kv => new SavedTransform
            {
                Excluded = kv.Value.Excluded.ToHashSet(),
                Multiplier = kv.Value.Effect is Multiplier m ? new SavedMultiplier { Inc = m.Inc, Dec = m.Dec } : null,
                Script = (kv.Value.Effect as Script)?.Source,
                Enabled = kv.Value.Enabled ? null : false,
            }),
            Locks = locks,
        });

    static SavedData Validated(SavedData d)
    {
        var transforms = new Dictionary<string, SavedTransform>();
        foreach (var (key, t) in d.Transforms ?? new())
        {
            var at = $"transforms.{key}";
            if (!IsFieldKey(key) && !IsCellPath(key))
                throw new JsonException($"{at}: a key is a field \"<table>.<field>\" or a cell \"db.<table>.<field>.<row>\".");
            if (t == null) throw new JsonException($"{at} is null.");
            DataFile.RejectUnknown(t.Unknown, at);
            if (t.Multiplier != null) DataFile.RejectUnknown(t.Multiplier.Unknown, at + ".multiplier");
            if ((t.Multiplier != null) == (t.Script != null))
                throw new JsonException($"{at} must have exactly one of \"multiplier\" and \"script\".");
            if (t.Script != null && string.IsNullOrWhiteSpace(t.Script)) throw new JsonException($"{at}.script is blank.");
            if (t.Excluded?.Contains(null) == true) throw new JsonException($"{at}.excluded holds null.");
            transforms[key] = new SavedTransform
            {
                Excluded = t.Excluded ?? new(), Multiplier = t.Multiplier, Script = t.Script?.Trim(), Enabled = t.Enabled == false ? false : null,
            };
        }
        var locks = d.Locks ?? new();
        foreach (var (path, value) in locks)
            if (value == null) throw new JsonException($"locks.{path} is null.");
        return new SavedData { Transforms = transforms, Locks = locks };
    }

    // Fractions of integer changes carry over per path, so ×0.5 on repeated +1 still adds 1 every other time.
    public static double TakeWhole(string path, double change)
    {
        var total = change + Carry.GetValueOrDefault(path);
        // Nudge so accumulated binary error (10 × 0.1 = 0.999…) still yields the whole unit.
        var whole = Math.Truncate(total + Math.CopySign(1e-9, total));
        Carry[path] = total - whole;
        return whole;
    }

    public static void ClearCarry(string path) => Carry.Remove(path);

    static void ClearFieldCarry(string field)
    {
        foreach (var path in Carry.Keys.Where(p => FormulaClassifier.FieldKey(p) == field).ToList()) Carry.Remove(path);
    }

    public static void ResetCarry() => Carry.Clear();
}
