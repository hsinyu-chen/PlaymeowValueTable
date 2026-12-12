using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json.Serialization;

namespace PlaymeowValueTable;

// A field's multiplier: scales the change of its "=${self} ± …" writes.
public sealed class Rule : ITransform
{
    // null = leave that direction untouched.
    public double? Inc { get; set; }
    public double? Dec { get; set; }
    // Source keys (FormulaClassifier) the modifiers skip.
    public HashSet<string> Excluded { get; set; } = new();

    [JsonIgnore]
    public bool IsEmpty => Inc == null && Dec == null;

    public bool Applies(string source) => source != FormulaClassifier.AbsoluteSource && !IsEmpty && !Excluded.Contains(source);

    public double Compute(in TransformInput w)
    {
        var delta = w.Next - w.Old;
        var modifier = delta > 0 ? Inc : delta < 0 ? Dec : null;
        return modifier == null ? w.Next : w.Old + delta * modifier.Value;
    }
}

// Per-game multipliers, scripts and locks, persisted in the plugin's data file. Main thread only.
public static class Rules
{
    static string _dataPath;
    static Dictionary<string, Rule> _rules = new();
    static Dictionary<string, Script> _scripts = new();
    static Dictionary<string, string> _locks = new();
    static readonly Dictionary<string, double> Carry = new();

    public static IReadOnlyDictionary<string, Rule> All => _rules;
    public static IReadOnlyDictionary<string, Script> Scripts => _scripts;
    public static IReadOnlyDictionary<string, string> Locks => _locks;

    public static void Init(string dataPath)
    {
        _dataPath = dataPath;
        var data = DataFile.Load(dataPath);
        var scripts = new Dictionary<string, Script>();
        foreach (var (field, source) in data.Scripts)
        {
            var compiled = data.Rules.ContainsKey(field)
                ? new CompileResult(CompileStatus.BadScript, null, "This field also had a multiplier when the plugin loaded, which is used instead. To use the script, clear the multiplier and save the script again.")
                : ScriptCompiler.Compile(source);
            if (compiled.Status != CompileStatus.Ok) Plugin.Log.LogError($"Script for {field} is inactive: {compiled.Message}");
            scripts[field] = new Script(field, source, compiled);
        }
        _rules = data.Rules;
        _scripts = scripts;
        _locks = data.Locks;
    }

    // What rewrites a field's RunJob writes; a multiplier saved alongside a script wins.
    public static ITransform TransformOf(string field) =>
        _rules.TryGetValue(field, out var rule) ? rule : _scripts.GetValueOrDefault(field);

    // Every change is saved to disk first; memory changes only after the save succeeded.
    public static void Put(string field, Rule rule)
    {
        var rules = new Dictionary<string, Rule>(_rules);
        if (rule.IsEmpty) rules.Remove(field);
        else rules[field] = rule;
        Save(rules, _scripts, _locks);
        _rules = rules;
        ClearFieldCarry(field);
    }

    // null removes the field's script.
    public static void PutScript(string field, Script script)
    {
        var scripts = new Dictionary<string, Script>(_scripts);
        if (script == null) scripts.Remove(field);
        else scripts[field] = script;
        Save(_rules, scripts, _locks);
        _scripts = scripts;
        ClearFieldCarry(field);
    }

    public static bool TryGetLock(string path, out string value) => _locks.TryGetValue(path, out value);

    public static void SetLock(string path, string value)
    {
        var locks = new Dictionary<string, string>(_locks);
        if (value == null) locks.Remove(path);
        else locks[path] = value;
        Save(_rules, _scripts, locks);
        _locks = locks;
    }

    static void Save(Dictionary<string, Rule> rules, Dictionary<string, Script> scripts, Dictionary<string, string> locks) =>
        DataFile.Save(_dataPath, new SavedData
        {
            Rules = rules,
            Scripts = scripts.ToDictionary(kv => kv.Key, kv => kv.Value.Source),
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
