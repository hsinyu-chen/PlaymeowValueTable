using System;
using System.Collections.Generic;
using System.Linq;

namespace PlaymeowValueTable;

// Per-game transforms and locks, persisted in the plugin's data file. Main thread only.
public static class Rules
{
    static string _dataPath;
    static Dictionary<string, Transform> _transforms = new();
    static Dictionary<string, string> _locks = new();
    static readonly Dictionary<string, double> Carry = new();

    public static IReadOnlyDictionary<string, Transform> All => _transforms;
    public static IReadOnlyDictionary<string, string> Locks => _locks;
    // Bumped on every saved transform or lock change; a script's run errors are status, not settings, and do not bump it.
    public static int Revision { get; private set; }

    public static void Init(string dataPath)
    {
        _dataPath = dataPath;
        var data = DataFile.Load(dataPath);
        var transforms = new Dictionary<string, Transform>();
        foreach (var (field, saved) in data.Transforms)
        {
            IEffect effect;
            if (saved.Script != null)
            {
                var compiled = ScriptCompiler.Compile(saved.Script);
                if (compiled.Status != CompileStatus.Ok) Plugin.Log.LogError($"Script for {field} is inactive: {compiled.Message}");
                effect = new Script(field, saved.Script, compiled);
            }
            else effect = new Multiplier(saved.Multiplier.Inc, saved.Multiplier.Dec);
            transforms[field] = new Transform(saved.Excluded, effect);
        }
        _transforms = transforms;
        _locks = data.Locks;
    }

    public static Transform TransformOf(string field) => _transforms.GetValueOrDefault(field);

    // Every change is saved to disk first; memory changes only after the save succeeded. null removes the field's transform.
    public static void Put(string field, Transform transform)
    {
        if (transform == null && !_transforms.ContainsKey(field)) return;
        var transforms = new Dictionary<string, Transform>(_transforms);
        if (transform == null) transforms.Remove(field);
        else transforms[field] = transform;
        Save(transforms, _locks);
        _transforms = transforms;
        Revision++;
        ClearFieldCarry(field);
    }

    public static bool TryGetLock(string path, out string value) => _locks.TryGetValue(path, out value);

    public static void SetLock(string path, string value)
    {
        var locks = new Dictionary<string, string>(_locks);
        if (value == null) locks.Remove(path);
        else locks[path] = value;
        Save(_transforms, locks);
        _locks = locks;
        Revision++;
    }

    static void Save(Dictionary<string, Transform> transforms, Dictionary<string, string> locks) =>
        DataFile.Save(_dataPath, new SavedData
        {
            Transforms = transforms.ToDictionary(kv => kv.Key, kv => new SavedTransform
            {
                Excluded = kv.Value.Excluded.ToHashSet(),
                Multiplier = kv.Value.Effect is Multiplier m ? new SavedMultiplier { Inc = m.Inc, Dec = m.Dec } : null,
                Script = (kv.Value.Effect as Script)?.Source,
            }),
            Locks = locks,
        });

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
