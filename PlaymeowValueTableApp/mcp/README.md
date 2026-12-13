# Playmeow Value Table MCP server

An [MCP](https://modelcontextprotocol.io) server for games built on the Playmeow engine that run the PlaymeowValueTable BepInEx mod. It lets an AI assistant such as Claude read the game's value tables, write log and write sources, scan for a value, change values (set, lock, pin, multipliers and scripts for a whole field or a single cell) and translate the value table's names.

## Requirements

- Node.js 22 or later. `server.mjs` is a single file with everything bundled; no `npm install` needed.
- Windows, and a game running the PlaymeowValueTable mod under the same Windows account.
- The mod from the same release as this server (see [Versions](#versions)).

## Register

Extract this zip anywhere, then replace `<path>` below with that folder.

**Claude Code**:

```
claude mcp add -s user playmeow -- node <path>\server.mjs
```

**Claude Desktop**: open Settings → Developer → Edit Config (the file is `%APPDATA%\Claude\claude_desktop_config.json`), add the server under `mcpServers`, then restart Claude Desktop:

```json
{
  "mcpServers": {
    "playmeow": {
      "command": "node",
      "args": ["<path>\\server.mjs"]
    }
  }
}
```

Backslashes in the JSON path must be doubled, e.g. `"C:\\Tools\\playmeow-mcp\\server.mjs"`.

## Tools

Every tool except `list_games` takes an optional `game`, the id from `list_games`; it can be left out while exactly one game is running.

Read tools:

- `list_games`: the running games, with the mod's version and whether it works with this server once a tool has talked to that game.
- `find_values`: search numeric cells by table, field or row name (translated or original), id or path; results are grouped by field, and each cell says whether a field or a cell transform governs it (a disabled one never does).
- `inspect_field`: one field's full state: every row's value, lock and pin and which transform governs it, the field transform, the cell transforms of its cells with whether each is enabled, and the game's write sources.
- `field_sources`: what the game's formulas add to or subtract from a field, and how often it is set outright.
- `write_log`: recent writes, newest first, with old → new value and their source.
- `scan`: Cheat Engine-style narrowing to find which cell holds a value you see in the game.
- `export_names`: the value table's names as a value table translation file, page by page.

Write tools (they change the game; marked destructive for the client):

- `set_transform`: set or remove a multiplier or script, either for a whole field (field transform, every row) or for one cell (cell transform), or switch one off and on with `enabled`. A cell transform replaces the field transform for that cell entirely: a source it excludes, or a script that fails, keeps the game's value there. A disabled transform keeps its settings and acts as if it were absent (a disabled cell transform leaves its cell to the field transform), so `enabled: false` is the undo that keeps the setting and `effect: "none"` the one that deletes it. Both also work on a transform whose field or cell is no longer in the game. Removing a key that has no transform changes nothing, and once the game data is ready the result says so.
- `set_value`: write one cell now.
- `set_lock`: lock or unlock one cell; unlocking also works after the cell is gone. Unlocking a cell that was not locked changes nothing, and once the game data is ready the result says so.
- `pin`: pin or unpin a cell for the app's pinned list. Unpinning a cell that was not pinned changes nothing, and once the game data is ready the result says so.
- `import_names`: store translations of the value table's names.

Transforms, locks, pins and translations are stored per game install in `<game folder>\BepInEx\config\` and apply to the app too. Values the game saves (including ones these tools changed) go into the save like any other value: back up your saves first.

## Translating the value table

The value table's names (tables, fields and rows) are in the game's own language. Ask the AI, for example, to "translate this game's value table into English". It then:

1. calls `export_names` (scope `untranslated` by default), which returns a document whose `names` maps each original name to its translation; an empty translation means untranslated;
2. translates every value, keeping each key exactly as given;
3. passes the document, or just its `names`, to `import_names`, and repeats from `export_names` at offset 0 until nothing untranslated is left.

An empty translation is skipped and never deletes a stored one; only `null` deletes a translation. Names this game does not have are skipped, so a file from another game is fine. Translated names show as `<translation> (<original>)` in the other tools, and searches match either.

## Versions

The app, the mod and this server are separate downloads; use the files from the same release for all of them. Before anything else, the server checks the mod's version on each game. When they do not work together, the tools for that game return an error that says what to update and shows the versions it can read, and `list_games` shows the reason (`mod-too-old`, `client-too-old` or `bad-hello`) instead of `compatible`.

## License

MIT, see `LICENSE`. The third-party packages bundled into `server.mjs` and their licenses are listed in `THIRD-PARTY-NOTICES.md`.
