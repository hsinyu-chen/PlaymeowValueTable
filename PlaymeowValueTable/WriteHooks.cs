using System;
using System.Collections.Generic;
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
    // Who sent a panel write ("app" or "mcp"); null for every other origin.
    public string Client;
}

// Bind jobs (Db.RunJob) carry the formula, so transforms are applied there; Db.Set only enforces
// locks and records the write log. All hooks run on the main thread.
public static class WriteHooks
{
    const int LogCapacity = 2000;

    static readonly LinkedList<LogEntry> Log = new();
    static long _seq;
    static string _currentSource;
    // Last log seq before the current RunJob: only entries after it belong to the job.
    static long _jobSeq;
    static string _modOrigin, _modClient;

    sealed class PendingWrite
    {
        public string Path, FieldKey, Source;
        public double Old;
        public Transform Transform;
    }

    [HarmonyPatch(typeof(Db), nameof(Db.RunJob))]
    static class RunJobPatch
    {
        static void Prefix(Job job, bool isCgPlaying, out PendingWrite __state)
        {
            _currentSource = null;
            _jobSeq = _seq;
            __state = Guard.Run("RunJob prefix", () => Classify(job, isCgPlaying), null);
        }

        // The source stays set while the transform writes, so a rewrite logged on its own keeps it.
        static void Postfix(PendingWrite __state)
        {
            if (__state != null) Guard.Run("RunJob postfix", () => Apply(__state));
            _currentSource = null;
        }
    }

    static PendingWrite Classify(Job job, bool isCgPlaying)
    {
        var to = job.to;
        var field = FormulaClassifier.FieldKey(to);
        if (field == null) return null;
        var from = job.from?.from;
        var formula = from != null && from.Type == JTokenType.String ? from.ToString() : null;
        var source = FormulaClassifier.RelativeSourceKey(to, formula) ?? FormulaClassifier.AbsoluteSource;
        _currentSource = source;
        if (source == FormulaClassifier.AbsoluteSource) Rules.ClearCarry(to);
        // A locked cell is rewritten to the lock value by the Set hook; transforming that would undo the lock.
        if (isCgPlaying || Rules.TryGetLock(to, out _)) return null;
        var transform = Rules.TransformOf(field);
        if (transform == null || !transform.Applies(source)) return null;
        var info = GameState.Field(field);
        if (info == null || !info.Numeric || !GameState.TryNumber(GameState.Get(to), out var old)) return null;
        return new PendingWrite { Path = to, FieldKey = field, Source = source, Old = old, Transform = transform };
    }

    // Works on the value the engine actually committed (after its own truncation and min/max clamp).
    static void Apply(PendingWrite w)
    {
        var current = GameState.Get(w.Path);
        if (!GameState.TryNumber(current, out var next)) return;
        var result = w.Transform.Effect.Compute(new TransformInput(w.Path, w.Old, next, w.Source));
        var target = Transforms.WriteText(w.Path, GameState.Field(w.FieldKey), w.Old, next, result);
        if (target != null && target != current) ModWrite(w.Path, target, "rule");
    }

    public static void ModWrite(string path, string value, string origin, string client = null)
    {
        _modOrigin = origin;
        _modClient = client;
        try { Db.Set(path, new JValue(value), false); }
        finally { _modOrigin = _modClient = null; }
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
        // A rule rewrite folds into its own job's game write; when that write changed nothing it has no entry,
        // and an older entry of the same cell must not absorb the rewrite.
        if (_modOrigin == "rule" && last != null && last.Seq > _jobSeq && last.Path == path && last.Origin == "game" && last.Final == null)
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
            // A rule rewrite logged on its own (the game's write changed nothing) keeps the job's source.
            Source = _modOrigin == null ? _currentSource ?? "other" : _currentSource,
            Origin = _modOrigin ?? "game",
            Client = _modClient,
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
