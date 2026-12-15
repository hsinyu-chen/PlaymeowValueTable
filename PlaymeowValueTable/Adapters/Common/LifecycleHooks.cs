namespace PlaymeowValueTable.Engine;

// Db.Init installs the schema: on the title screen and for a new game, in every family (Db.Install is inlined in some).
static class SchemaInstalledHook
{
    static void Postfix() => Guard.Run("Db.Init postfix", () => GameState.OnLoaded("Db.Init"));
}

static class LoadedHook
{
    static void Postfix() => Guard.Run("Db load postfix", () => GameState.OnLoaded("Db load"));
}
