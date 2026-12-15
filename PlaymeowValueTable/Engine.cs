using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;

namespace PlaymeowValueTable;

// What core needs from the game engine. Each engine family has its own adapter assembly built against that family's
// interop (EngineHost picks it); core never references the engine's Render.* types.
public interface IEngine
{
    // Every game member the adapter calls without patching it, the Newtonsoft and Il2Cpp corlib ones it reads values
    // through included: the game's interop holds only what its build kept.
    IEnumerable<GameMethod> Calls { get; }

    // Every game method the adapter patches.
    IEnumerable<GameHook> Hooks { get; }

    // Db.Get(path) as text; null when the path holds nothing.
    string Get(string path);

    // Db.Set(path, value) with the value as a string token, so the Set hooks see the write like any other.
    void Set(string path, string value);

    // Every db table with its fields' schema (Db._dbConfig, or DataAccessObject.GetSchema() in RenderJson); empty before the schema is installed.
    List<TableSchema> Schema();

    // The rows of a db table in engine order, each cell copied to text; null when the table has no DAO.
    List<Dictionary<string, string>> Rows(string table);
}

public sealed record TableSchema(string Table, List<FieldInfo> Fields);

// The bind job a GeDbJob.Execute hook entered. Read when the job's write arrives: Execute expands `to` and the
// formula into the job's config in place, after the hook ran.
public interface IJobConfig
{
    string To { get; }

    // from.from when it is a string, else null.
    string Formula { get; }
}

// A game method by its exact parameter types; a property getter is its get_<name> method, a constructor is .ctor.
public sealed record GameMethod(Type Type, string Name, params Type[] Parameters)
{
    public static GameMethod Getter(Type type, string property) => new(type, "get_" + property);

    public static GameMethod Constructor(Type type, params Type[] parameters) => new(type, ConstructorInfo.ConstructorName, parameters);

    public bool IsConstructor => Name == ConstructorInfo.ConstructorName;

    public override string ToString() => $"{TypeName(Type)}.{Name}({string.Join(", ", Parameters.Select(TypeName))})";

    static string TypeName(Type t)
    {
        if (!t.IsGenericType) return t.FullName ?? t.Name;
        var name = t.GetGenericTypeDefinition().FullName;
        return name.Substring(0, name.IndexOf('`')) + "<" + string.Join(", ", t.GetGenericArguments().Select(TypeName)) + ">";
    }
}

// Handlers: a static class whose static Prefix, Postfix and Finalizer methods follow Harmony's conventions.
public sealed record GameHook(GameMethod Target, Type Handlers);
