using System;
using System.Collections.Generic;
using System.Text.Json;
using BepInEx.Configuration;

namespace PlaymeowValueTable;

public sealed class Rule
{
    // null = leave that direction untouched (not the same as ×1, which still re-writes the value).
    public double? Inc { get; set; }
    public double? Dec { get; set; }
    // Source keys (FormulaClassifier) the modifiers skip.
    public HashSet<string> Excluded { get; set; } = new();

    public bool IsEmpty => Inc == null && Dec == null;
}

// Per-game rule and lock store, persisted in the plugin's BepInEx config. Main thread only.
public static class Rules
{
    static ConfigEntry<string> _rulesCfg, _locksCfg;
    static Dictionary<string, Rule> _rules = new();
    static Dictionary<string, string> _locks = new();
    static readonly Dictionary<string, double> Carry = new();

    public static IReadOnlyDictionary<string, Rule> All => _rules;
    public static IReadOnlyDictionary<string, string> Locks => _locks;

    public static void Init(ConfigFile config)
    {
        _rulesCfg = config.Bind("Data", "Rules", "{}", "Per-field modifier rules (JSON, edited from the value table app).");
        _locksCfg = config.Bind("Data", "Locks", "{}", "Locked values by db path (JSON, edited from the value table app).");
        _rules = Load<Dictionary<string, Rule>>(_rulesCfg) ?? new();
        _locks = Load<Dictionary<string, string>>(_locksCfg) ?? new();
    }

    static T Load<T>(ConfigEntry<string> entry) where T : class
    {
        try { return JsonSerializer.Deserialize<T>(entry.Value); }
        catch (Exception e)
        {
            Plugin.Log.LogError($"Config {entry.Definition.Key} is not valid JSON, starting empty: {e.Message}");
            return null;
        }
    }

    public static bool TryGet(string fieldKey, out Rule rule) => _rules.TryGetValue(fieldKey, out rule);

    public static void Put(string fieldKey, Rule rule)
    {
        if (rule.IsEmpty) _rules.Remove(fieldKey);
        else _rules[fieldKey] = rule;
        _rulesCfg.Value = JsonSerializer.Serialize(_rules);
    }

    public static bool TryGetLock(string path, out string value) => _locks.TryGetValue(path, out value);

    public static void SetLock(string path, string value)
    {
        if (value == null) _locks.Remove(path);
        else _locks[path] = value;
        _locksCfg.Value = JsonSerializer.Serialize(_locks);
    }

    // Fractions of scaled integer deltas carry over per path, so ×0.5 on repeated +1 still adds 1 every other time.
    public static double TakeWhole(string path, double scaledDelta)
    {
        var total = scaledDelta + Carry.GetValueOrDefault(path);
        // Nudge so accumulated binary error (10 × 0.1 = 0.999…) still yields the whole unit.
        var whole = Math.Truncate(total + Math.CopySign(1e-9, total));
        Carry[path] = total - whole;
        return whole;
    }

    public static void ClearCarry(string path) => Carry.Remove(path);

    public static void ResetCarry() => Carry.Clear();
}
