using System;
using System.Collections.Generic;

namespace PlaymeowValueTable;

public sealed class LogEntry
{
    public long Seq;
    public DateTime Time;
    public string Path, Old, New, Final, Source, Origin;
    // Who sent a panel write ("app" or "mcp"); null for every other origin.
    public string Client;
}

// What a Db.Set prefix hands to its postfix; null for a path that is not a cell.
public sealed class SetState
{
    internal string Path, Old;
    internal JobWrite Job;

    // The lock value the write must be replaced with, or null.
    public string Lock { get; internal set; }
}

// A bind job's own write: the Set of the job's `to` while the job runs.
sealed class JobWrite
{
    public string Source;
    // Last log seq before the write: only entries after it belong to the job.
    public long Seq;
    // Set when a transform rewrites the write.
    public Transform Transform;
    public string FieldKey;
    public double Old;
}

// Bind jobs (GeDbJob.Execute) carry the formula; Db.Set sees every write. An Execute hook pushes its job, and the Set
// of that job's `to` inside it is the job's write: the job's source labels it, and a transform rewrites it in the Set
// postfix, before Execute tells the scene's watchers. Whether a job wrote is decided by seeing its Set. A nested job is
// on top of the stack, so it never takes an outer job's write. All hooks run on the main thread.
public static class WriteHooks
{
    const int LogCapacity = 2000;

    static readonly LinkedList<LogEntry> Log = new();
    static long _seq;
    static readonly Stack<JobContext> Jobs = new();
    static string _modOrigin, _modClient;
    // The job a "rule" rewrite belongs to.
    static JobWrite _modJob;

    sealed class JobContext
    {
        public IJobConfig Config;
        public bool CgPlaying;
        // The job's write has been seen; later Sets while it runs (from its watchers) are not the job's.
        public bool Claimed;
    }

    public static void EnterJob(IJobConfig job, bool isCgPlaying) => Jobs.Push(new JobContext { Config = job, CgPlaying = isCgPlaying });

    // Called once for every EnterJob, also when Execute throws.
    public static void ExitJob() => Jobs.Pop();

    // The CG flag the innermost running job entered with; false outside a job.
    public static bool JobCgPlaying => Jobs.Count > 0 && Jobs.Peek().CgPlaying;

    public static SetState BeforeSet(string path, bool isCgPlaying) =>
        Guard.Run("Db.Set prefix", () => Before(path, isCgPlaying), null);

    static SetState Before(string path, bool isCgPlaying)
    {
        // Cell paths only: table/row-level writes would serialize whole tables into the log.
        if (FormulaClassifier.FieldKey(path) == null) return null;
        var state = new SetState { Path = path, Old = GameState.Get(path) ?? "" };
        if (_modOrigin != null) return state;
        if (!isCgPlaying && Rules.TryGetLock(path, out var locked)) state.Lock = locked;
        state.Job = ClaimJobWrite(path, state.Old);
        return state;
    }

    static JobWrite ClaimJobWrite(string path, string old)
    {
        if (Jobs.Count == 0) return null;
        var job = Jobs.Peek();
        if (job.Claimed || job.Config.To != path) return null;
        job.Claimed = true;
        var source = FormulaClassifier.RelativeSourceKey(path, job.Config.Formula) ?? FormulaClassifier.AbsoluteSource;
        if (source == FormulaClassifier.AbsoluteSource) Rules.ClearCarry(path);
        var write = new JobWrite { Source = source, Seq = _seq };
        // A locked cell is rewritten to the lock value by this Set; transforming that would undo the lock.
        if (job.CgPlaying || Rules.TryGetLock(path, out _)) return write;
        // A cell's own transform that skips this source leaves the write alone; its field's transform is not asked.
        var transform = Rules.TransformFor(path);
        if (transform == null || !transform.Applies(source)) return write;
        var field = FormulaClassifier.FieldKey(path);
        var info = GameState.Field(field);
        if (info == null || !info.Numeric || !GameState.TryNumber(old, out var o)) return write;
        write.Transform = transform;
        write.FieldKey = field;
        write.Old = o;
        return write;
    }

    public static void AfterSet(SetState state)
    {
        if (state == null) return;
        Guard.Run("Db.Set postfix", () => Record(state));
        if (state.Job?.Transform != null) Guard.Run("Transform", () => Apply(state.Path, state.Job));
    }

    // Works on the value the engine actually committed (after its own truncation and min/max clamp).
    static void Apply(string path, JobWrite w)
    {
        var current = GameState.Get(path);
        if (!GameState.TryNumber(current, out var next)) return;
        var result = w.Transform.Effect.Compute(new TransformInput(path, w.Old, next, w.Source));
        var target = Transforms.WriteText(path, GameState.Field(w.FieldKey), w.Old, next, result);
        if (target != null && target != current) Write(path, target, "rule", null, w);
    }

    public static void ModWrite(string path, string value, string origin, string client = null) => Write(path, value, origin, client, null);

    static void Write(string path, string value, string origin, string client, JobWrite job)
    {
        _modOrigin = origin;
        _modClient = client;
        _modJob = job;
        try { EngineHost.Engine.Set(path, value); }
        finally { _modOrigin = _modClient = null; _modJob = null; }
    }

    static void Record(SetState state)
    {
        var path = state.Path;
        var now = GameState.Get(path) ?? "";
        if (now == state.Old) return;
        var last = Log.Last?.Value;
        // A rule rewrite folds into its own job's game write; when that write changed nothing it has no entry,
        // and an older entry of the same cell must not absorb the rewrite.
        if (_modOrigin == "rule" && last != null && last.Seq > _modJob.Seq && last.Path == path && last.Origin == "game" && last.Final == null)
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
            Old = state.Old,
            New = now,
            // A rule rewrite logged on its own (the game's write changed nothing) keeps the job's source.
            Source = _modOrigin == null ? state.Job?.Source ?? "other" : _modJob?.Source,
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
