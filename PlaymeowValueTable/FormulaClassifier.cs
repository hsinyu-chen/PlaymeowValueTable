using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.RegularExpressions;

namespace PlaymeowValueTable;

// Shared by the load-time source index and the runtime write hooks so both group writes identically.
public static class FormulaClassifier
{
    // Source key of every write that is not "=${self} ± …".
    public const string AbsoluteSource = "absolute";

    static readonly Regex Ref = new(@"\$\{([^}]*)\}", RegexOptions.Compiled);

    // Source key of a self-relative "=${self} ± expr" write, or null when the write is a reset,
    // recomputation, copy, multiplication or any other shape the modifiers must not touch.
    // Key = operator + the other values the expression references (table.field, row dropped), or "const".
    public static string RelativeSourceKey(string to, string formula)
    {
        if (string.IsNullOrEmpty(to) || string.IsNullOrEmpty(formula)) return null;
        var f = formula.Trim();
        if (!f.StartsWith("=")) return null;
        var self = "${" + to + "}";
        var body = f.Substring(1).TrimStart();
        if (!body.StartsWith(self, StringComparison.Ordinal)) return null;
        if (body.IndexOf(self, self.Length, StringComparison.Ordinal) >= 0) return null;
        var rest = body.Substring(self.Length).TrimStart();
        if (rest.Length < 2 || (rest[0] != '+' && rest[0] != '-')) return null;

        var refs = new SortedSet<string>(StringComparer.Ordinal);
        foreach (Match m in Ref.Matches(rest)) refs.Add(RefKey(m.Groups[1].Value));
        return rest[0] + ":" + (refs.Count == 0 ? "const" : string.Join(",", refs));
    }

    // "db.<table>.<field>.<row>" -> "<table>.<field>"; other references are kept verbatim.
    static string RefKey(string inner)
    {
        var p = inner.Split('.');
        return p.Length == 4 && p[0] == "db" ? p[1] + "." + p[2] : inner;
    }

    public static string FieldKey(string path)
    {
        if (path == null) return null;
        var p = path.Split('.');
        return p.Length == 4 && p[0] == "db" ? p[1] + "." + p[2] : null;
    }

    public static (char Op, string[] Refs) Parse(string sourceKey)
    {
        var colon = sourceKey.IndexOf(':');
        var tail = sourceKey.Substring(colon + 1);
        return (sourceKey[0], tail == "const" ? Array.Empty<string>() : tail.Split(',').ToArray());
    }
}
