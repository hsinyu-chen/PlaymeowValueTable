using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;

namespace PlaymeowValueTable;

// Per-game transforms and locks, persisted in the plugin's data file. Main thread only.
// Every saved change bumps DataFile.Revision; a script's run errors are status, not settings, and do not bump it.
// A transform is keyed by its field "<table>.<field>" (every row) or by one cell "db.<table>.<field>.<row>"; a cell's
// own transform replaces its field's for that cell.
public static class Rules
{
    static DataFile<SavedData> _file;
    static Dictionary<string, Transform> _transforms = new();
    static Dictionary<string, string> _locks = new();
    static readonly Dictionary<string, double> Carry = new();

    public static IReadOnlyDictionary<string, Transform> All => _transforms;
    public static IReadOnlyDictionary<string, string> Locks => _locks;

    public static void Init(string dataPath)
    {
        _file = new DataFile<SavedData>(dataPath, Validated);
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
            transforms[key] = new Transform(saved.Excluded, effect);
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

    // The transform for a job's write to a cell: the cell's own, else its field's.
    public static Transform TransformFor(string path) =>
        _transforms.GetValueOrDefault(path) ?? _transforms.GetValueOrDefault(FormulaClassifier.FieldKey(path));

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
            transforms[key] = new SavedTransform { Excluded = t.Excluded ?? new(), Multiplier = t.Multiplier, Script = t.Script?.Trim() };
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
