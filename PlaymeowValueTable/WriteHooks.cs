using System;
using System.Collections.Generic;
using System.Globalization;
using HarmonyLib;
using Newtonsoft.Json.Linq;
using Render.Models;
using Render.Structs.Game;

namespace PlaymeowValueTable;

public sealed class LogEntry
{
    public long Seq;
    public DateTime Time;
    public string Path, Old, New, Final, Source, Origin;
}

// Bind jobs (Db.RunJob) carry the formula, so modifiers are applied there; Db.Set only enforces locks
// and records the write log. All hooks run on the main thread.
public static class WriteHooks
{
    public const string AbsoluteSource = "absolute";
    const int LogCapacity = 2000;

    static readonly LinkedList<LogEntry> Log = new();
    static long _seq;
    static string _currentSource;
    static string _modOrigin;

    sealed class PendingWrite
    {
        public string Path, FieldKey;
        public double Old;
        public Rule Rule;
    }

    [HarmonyPatch(typeof(Db), nameof(Db.RunJob))]
    static class RunJobPatch
    {
        static void Prefix(Job job, bool isCgPlaying, out PendingWrite __state)
        {
            _currentSource = null;
            __state = Guard.Run("RunJob prefix", () => Classify(job, isCgPlaying), null);
        }

        static void Postfix(PendingWrite __state)
        {
            _currentSource = null;
            if (__state != null) Guard.Run("RunJob postfix", () => Apply(__state));
        }
    }

    static PendingWrite Classify(Job job, bool isCgPlaying)
    {
        var to = job.to;
        var field = FormulaClassifier.FieldKey(to);
        if (field == null) return null;
        var from = job.from?.from;
        var formula = from != null && from.Type == JTokenType.String ? from.ToString() : null;
        var source = FormulaClassifier.RelativeSourceKey(to, formula);
        _currentSource = source ?? AbsoluteSource;
        if (source == null)
        {
            Rules.ClearCarry(to);
            return null;
        }
        // A locked cell is rewritten to the lock value by the Set hook; scaling that would undo the lock.
        if (isCgPlaying || Rules.TryGetLock(to, out _)) return null;
        if (!Rules.TryGet(field, out var rule) || rule.IsEmpty || rule.Excluded.Contains(source)) return null;
        var info = GameState.Field(field);
        if (info == null || !info.Numeric || !GameState.TryNumber(GameState.Get(to), out var old)) return null;
        return new PendingWrite { Path = to, FieldKey = field, Old = old, Rule = rule };
    }

    // Cap on one scaled change, well inside double's exact-integer range.
    const double MaxScaledDelta = 1e15;

    // Scales the delta the engine actually committed (after its own truncation and min/max clamp).
    static void Apply(PendingWrite w)
    {
        var current = GameState.Get(w.Path);
        if (!GameState.TryNumber(current, out var now)) return;
        var delta = now - w.Old;
        if (delta == 0) return;
        var modifier = delta > 0 ? w.Rule.Inc : w.Rule.Dec;
        if (modifier == null) return;
        var scaled = Math.Clamp(delta * modifier.Value, -MaxScaledDelta, MaxScaledDelta);

        string target;
        if (GameState.Field(w.FieldKey).IsInteger)
        {
            var final = Math.Clamp(w.Old + Rules.TakeWhole(w.Path, scaled), int.MinValue, int.MaxValue);
            // Db.Set keeps only the leading digits of an integer string, so it must never see an exponent.
            target = ((long)final).ToString(CultureInfo.InvariantCulture);
        }
        else
        {
            target = (w.Old + scaled).ToString("0.###############", CultureInfo.InvariantCulture);
        }
        if (target != current) ModWrite(w.Path, target, "rule");
    }

    public static void ModWrite(string path, string value, string origin)
    {
        _modOrigin = origin;
        try { Db.Set(path, new JValue(value), false); }
        finally { _modOrigin = null; }
    }

    [HarmonyPatch(typeof(Db), nameof(Db.Set))]
    static class SetPatch
    {
        static void Prefix(string path, ref JToken value, bool isCgPlaying, out string __state)
        {
            string old = null, locked = null;
            Guard.Run("Set prefix", () =>
            {
                // Cell paths only: table/row-level writes would serialize whole tables into the log.
                if (FormulaClassifier.FieldKey(path) == null) return;
                old = GameState.Get(path) ?? "";
                if (_modOrigin == null && !isCgPlaying) Rules.TryGetLock(path, out locked);
            });
            __state = old;
            if (locked != null) value = new JValue(locked);
        }

        static void Postfix(string path, string __state)
        {
            if (__state != null) Guard.Run("Set postfix", () => Record(path, __state));
        }
    }

    static void Record(string path, string old)
    {
        var now = GameState.Get(path) ?? "";
        if (now == old) return;
        var last = Log.Last?.Value;
        // A rule rewrite follows its game write within the same RunJob, so it folds into that entry.
        if (_modOrigin == "rule" && last != null && last.Path == path && last.Origin == "game" && last.Final == null)
        {
            last.Final = now;
            last.Origin = _modOrigin;
            return;
        }
        Log.AddLast(new LogEntry
        {
            Seq = ++_seq,
            Time = DateTime.Now,
            Path = path,
            Old = old,
            New = now,
            Source = _modOrigin == null ? _currentSource ?? "other" : null,
            Origin = _modOrigin ?? "game",
        });
        if (Log.Count > LogCapacity) Log.RemoveFirst();
    }

    public static List<LogEntry> Since(long seq)
    {
        var list = new List<LogEntry>();
        for (var n = Log.Last; n != null && n.Value.Seq > seq; n = n.Previous) list.Add(n.Value);
        return list;
    }

    public static long LastSeq => _seq;
}
