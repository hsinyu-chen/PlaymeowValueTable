using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Runtime.CompilerServices;
using DynamicExpresso;
using DynamicExpresso.Exceptions;

namespace PlaymeowValueTable;

// One bind job's write of a field: its value before the job and the value the job committed.
public readonly record struct TransformInput(string Path, double Old, double Next, string Source);

// A field's or a cell's rewrite of the game's bind-job writes: one effect behind one source filter. Main thread only.
public sealed class Transform
{
    readonly HashSet<string> _excluded;

    public Transform(IEnumerable<string> excluded, IEffect effect, bool enabled)
    {
        _excluded = new HashSet<string>(excluded ?? Array.Empty<string>());
        Effect = effect ?? throw new ArgumentNullException(nameof(effect));
        Enabled = enabled;
    }

    // Source keys (FormulaClassifier) the effect skips.
    public IReadOnlySet<string> Excluded => _excluded;
    public IEffect Effect { get; }
    // A disabled transform keeps its settings and acts as if it were absent.
    public bool Enabled { get; }

    // Db.Set prefix of a job's write: whether the effect acts on a write with this source key.
    public bool Applies(string source) => !_excluded.Contains(source) && Effect.Applies(source);
}

// What a transform does to a write: a Multiplier or a Script.
public interface IEffect
{
    // Sources the effect itself can act on, before the transform's exclusions.
    bool Applies(string source);

    // Db.Set postfix of a job's write: the value to write; returning Next keeps the game's value.
    double Compute(in TransformInput w);
}

// Scales the change of "=${self} ± …" writes.
public sealed class Multiplier : IEffect
{
    public Multiplier(double? inc, double? dec)
    {
        Inc = inc;
        Dec = dec;
    }

    // null = leave that direction untouched.
    public double? Inc { get; }
    public double? Dec { get; }

    public bool IsEmpty => Inc == null && Dec == null;

    public bool Applies(string source) => source != FormulaClassifier.AbsoluteSource && !IsEmpty;

    public double Compute(in TransformInput w)
    {
        var delta = w.Next - w.Old;
        var modifier = delta > 0 ? Inc : delta < 0 ? Dec : null;
        return modifier == null ? w.Next : w.Old + delta * modifier.Value;
    }
}

public static class Transforms
{
    // Cap on one change, well inside double's exact-integer range.
    const double MaxChange = 1e15;

    // Text to write back for a transform result, or null when the result is the game's own value.
    public static string WriteText(string path, FieldInfo info, double old, double next, double result)
    {
        if (result == next) return null;
        var change = Math.Clamp(result - old, -MaxChange, MaxChange);
        if (info.IsInteger)
        {
            var final = Math.Clamp(old + Rules.TakeWhole(path, change), int.MinValue, int.MaxValue);
            // Db.Set keeps only the leading digits of an integer string, so it must never see an exponent.
            return ((long)final).ToString(CultureInfo.InvariantCulture);
        }
        return (old + change).ToString("0.###############", CultureInfo.InvariantCulture);
    }
}

public delegate double ScriptFn(double old, double next, double delta, string source, string row);

public enum CompileStatus { Ok, BadScript, EngineUnavailable }

public readonly record struct CompileResult(CompileStatus Status, ScriptFn Fn, string Message);

// A transform's script. The source is kept apart from the compiled delegate, so a script that does not compile
// at load (engine missing, engine version change) stays saved, inactive, with the reason.
public sealed class Script : IEffect
{
    const int MaxLogged = 200;
    static readonly HashSet<string> Logged = new();

    readonly ScriptFn _fn;

    // The transform's key, a field or a cell, for the log.
    public string Key { get; }
    public string Source { get; }
    // Why the script does not run, or null when it does.
    public string Inactive { get; }
    public int Errors { get; private set; }
    public string LastError { get; private set; }

    public Script(string key, string source, CompileResult compiled)
    {
        Key = key;
        Source = source;
        _fn = compiled.Status == CompileStatus.Ok ? compiled.Fn : null;
        Inactive = _fn == null ? compiled.Message ?? "not compiled" : null;
    }

    public bool Applies(string source) => _fn != null;

    public double Compute(in TransformInput w)
    {
        var row = w.Path.Substring(w.Path.LastIndexOf('.') + 1);
        double result;
        ScriptScope.Enter(w.Path, w.Next);
        try { result = _fn(w.Old, w.Next, w.Next - w.Old, w.Source, row); }
        catch (Exception e) { return Fail(e.Message, w.Next); }
        finally { ScriptScope.Exit(); }
        return double.IsFinite(result)
            ? result
            : Fail($"The result is {result.ToString(CultureInfo.InvariantCulture)}, not a finite number.", w.Next);
    }

    double Fail(string message, double next)
    {
        Errors++;
        LastError = message;
        if (Logged.Count < MaxLogged && Logged.Add(Key + "\n" + message))
            Plugin.Log.LogWarning($"Script for {Key} failed, the game's value is kept (each message is logged once): {message}");
        return next;
    }
}

// The cell a script is running for, so get() and field() can resolve it. Main thread only.
public static class ScriptScope
{
    static string _path;
    static double _next;

    public static void Enter(string path, double next)
    {
        _path = path;
        _next = next;
    }

    public static void Exit() => _path = null;

    public static double Get(string path)
    {
        if (FormulaClassifier.FieldKey(path) == null)
            throw new InvalidOperationException($"get(\"{path}\"): not a cell path db.<table>.<field>.<row>.");
        // The cell being written already holds the game's value; this states it rather than relying on that.
        if (path == _path) return _next;
        var raw = GameState.Get(path);
        if (raw == null) throw new InvalidOperationException($"get(\"{path}\"): no such cell.");
        if (!GameState.TryNumber(raw, out var v)) throw new InvalidOperationException($"get(\"{path}\"): \"{raw}\" is not a number.");
        return v;
    }

    public static double Field(string field)
    {
        if (_path == null) throw new InvalidOperationException("field() works only while a script runs.");
        if (string.IsNullOrEmpty(field) || field.Contains('.'))
            throw new InvalidOperationException($"field(\"{field}\"): takes a field id of the same table, e.g. field(\"gold\").");
        var p = _path.Split('.');
        return Get($"db.{p[1]}.{field}.{p[3]}");
    }
}

// The only class that touches DynamicExpresso. Its fields, signatures and static state are DE-free and DE types
// appear only inside NoInlining bodies, so it still loads without DynamicExpresso.Core.dll and reports why.
public static class ScriptCompiler
{
    static readonly string[] ParameterNames = { "old", "next", "delta", "source", "row" };
    static object _interpreter;

    // Set on the first failed engine load; scripts stay inactive for the rest of the session.
    public static string Unavailable { get; private set; }

    public static CompileResult Compile(string source)
    {
        if (Unavailable != null) return new(CompileStatus.EngineUnavailable, null, Unavailable);
        try { return CompileWithEngine(source); }
        catch (Exception e) when (e is FileNotFoundException or FileLoadException or BadImageFormatException
                                      or TypeLoadException or TypeInitializationException or MissingMemberException)
        {
            Unavailable = $"{e.GetType().Name}: {e.Message}";
            Plugin.Log.LogError($"Script engine (DynamicExpresso) could not be loaded; scripts are inactive: {e}");
            return new(CompileStatus.EngineUnavailable, null, Unavailable);
        }
        catch (Exception e) { return new(CompileStatus.BadScript, null, e.Message); }
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    static CompileResult CompileWithEngine(string source)
    {
        var it = (Interpreter)(_interpreter ??= NewInterpreter());
        var parameters = new[]
        {
            new Parameter("old", typeof(double)), new Parameter("next", typeof(double)), new Parameter("delta", typeof(double)),
            new Parameter("source", typeof(string)), new Parameter("row", typeof(string)),
        };
        try
        {
            var type = it.Parse(source, parameters).ReturnType;
            if (!IsNumber(type)) return new(CompileStatus.BadScript, null, $"The script returns {type.Name}; it must return a number.");
            return new(CompileStatus.Ok, it.ParseAsDelegate<ScriptFn>(source, ParameterNames), null);
        }
        catch (DynamicExpressoException e) { return new(CompileStatus.BadScript, null, e.Message); }
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    static object NewInterpreter()
    {
        var it = new Interpreter(InterpreterOptions.PrimitiveTypes | InterpreterOptions.SystemKeywords)
            .Reference(typeof(Math))
            .EnableAssignment(AssignmentOperators.None);
        it.SetFunction("get", new Func<string, double>(ScriptScope.Get));
        it.SetFunction("field", new Func<string, double>(ScriptScope.Field));
        return it;
    }

    static bool IsNumber(Type t) => Type.GetTypeCode(t) is >= TypeCode.SByte and <= TypeCode.Decimal;
}
