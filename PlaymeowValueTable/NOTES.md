# PlaymeowValueTable

A generic BepInEx 6 IL2CPP plugin for Playmeow-engine games (runtime `StreamingAssets\version.txt` `BuildVersion 0.14.19`). It serves a JSON API on a named pipe; the desktop app in `..\PlaymeowValueTableApp` (Tauri) is the UI. Features:
- **Value table**: every game db value, with titles.
- **Scan**: Cheat Engine-style narrowing. Each client (app, MCP) owns its scan and compares its own `values` snapshots; the mod keeps no scan state.
- **Write log**: a live log of db writes.
- **Per-field transforms**: one per field, an effect behind a source filter. The effect is a multiplier (increase ×a / decrease ×b, applied to the change) or a script (a C# expression whose value is written); the filter lists the write sources it skips.
- **Locks and direct set**.
- **Pins**: cells marked for quick access, shared by every client.
- **Value table translation**: user translations of table, field and row titles (the value table names), which the games never translate; the clients export and import them.

Target games: s17 (CaoCaosAmbition, where development happens) and 紅衣少女, which runs the same runtime build.

## Build / deploy
- Build: `dotnet build -c Release -p:GameInteropDir=<game>\BepInEx\interop`. BepInEx generates the interop folder on the game's first run; any game on runtime 0.14.19 serves (development uses s17's). Without the property, or with a folder that holds no dlls, the build stops with an error.
- Deploy: copy `PlaymeowValueTable.dll` and `DynamicExpresso.Core.dll` from `bin\Release\net6.0\` to `<game>\BepInEx\plugins\PlaymeowValueTable\`. Without `DynamicExpresso.Core.dll` the plugin still runs; only scripts are inactive.
- App: `npm install` then `npm run build` in `..\PlaymeowValueTableApp` (Angular build, MCP bundle, then `cargo build --release --manifest-path src-tauri/Cargo.toml`). Run `src-tauri\target\release\playmeow-value-table.exe`; it lists running games by pipe name.
- MCP: `..\PlaymeowValueTableApp\mcp\dist\server.mjs`, tools over the same pipe that read and write (set, lock, pin, transforms); `..\PlaymeowValueTableApp\README.md` has the registration command.
- Release version: one source, `version` in `..\PlaymeowValueTableApp\package.json`. The csproj reads it into `Version` (so `MyPluginInfo.PLUGIN_VERSION` and `hello`), `tauri.conf.json` names that file as its `version`, and the MCP bundle imports it. The mod build stops with an error when the file or its version is missing.
- Pipe: `\\.\pipe\PlaymeowValueTable-<ProcessName>-<pid>`, printed in the BepInEx console.
- Data files: in `BepInEx\config`, so each game install keeps its own. One mechanism (`DataFile<T>` in `DataFile.cs`) loads and saves all of them; each store adds its own checks.
  - `PlaymeowValueTable.data.json`, transforms and locks: `{"version": 1, "transforms": {"<table>.<field>": {"excluded": [...], "multiplier": {"inc", "dec"}} | {"excluded": [...], "script": "<source>"}}, "locks": {"<path>": "<value>"}}`. A missing or null `transforms`, `locks` or `excluded` is empty.
  - `PlaymeowValueTable.pins.json`, pins: `{"version": 1, "pins": ["<cell path>", ...]}` in pin order. A missing or null `pins` is empty; a null or repeated path is unreadable.
  - `PlaymeowValueTable.names.json`, value table translations: `{"version": 1, "names": {"<original title>": "<translation>"}}`, keyed by the original title verbatim (never trimmed). A missing or null `names` is empty; an empty original or a null or blank translation is unreadable; translations load trimmed.
  - Versioning: top-level `version` is the file's format, currently 1; a file without it is format 1. The loader reads `version` before the strict read. A file whose version is above what this build reads is left alone: nothing is loaded from it, it is never renamed or overwritten, the load is logged as an error, `state.newerDataFiles` lists it, and every op that would change it fails with 409 `data-file-newer`. Every save writes `version`.
  - Written atomically (temp file, flush, move) before memory changes; a failed save leaves the old state.
  - A missing file is empty. A file that does not parse, or holds anything this version does not read (a `version` that is not a positive integer; an unknown key at any level, `rules` and `scripts` included; an entry with no effect or both; a blank script; a null entry, `excluded` item or lock value), is renamed to `.bad-<timestamp>`, logged as an error, and that store starts empty. STJ 6 ignores unknown members, so every level collects them through `[JsonExtensionData]` and the loader rejects any.
- Saves: back up before testing. Any value written through the plugin lands in the save 0.3–3 s later.

## Design (decided 2026-12-12)
- **UI.** Out of process, because IMGUI is stripped in these builds. The Tauri app's Rust side (`src-tauri`) only lists pipes and passes request lines through; all UI logic is in the Angular app (`src`), with titles, filters and the scan engine in `shared`, which the MCP server (`mcp`) uses too.
- **Transport.** A named pipe with `PipeOptions.CurrentUserOnly`: other Windows accounts cannot open it. A remote machine would need this account's credentials.
  - Protocol: one connection per request. The client sends one JSON line `{op, args}` and gets one line `{status, body}`.
  - Requests over 64 KB are dropped without a reply, because the client is still blocked writing. Reads and writes time out after 5 s.
  - Requests run on the Unity main thread. Work still queued after a 3 s timeout is cancelled and never runs late. `hello` is the exception: it holds only constants, so the pipe thread answers it.
- **Protocol version.** The mod, the app and the MCP server ship as separate downloads and may be mixed. `hello` replies `{api, minClient, version}`:
  - `api`, an integer: the protocol version, bumped on any op or shape change a client may rely on, additions included.
  - `minClient`, an integer: the oldest client `api` this mod still serves correctly, raised only on an incompatible change (an op or key removed or renamed, a type or a meaning changed).
  - `version`, a string: the plugin's release version (`MyPluginInfo.PLUGIN_VERSION`).
  - Currently `api` 1, `minClient` 1 (`Api.ProtocolVersion`, `Api.MinClientProtocol`).
  - `hello` never returns `game-busy` (it skips the main thread), so a game busy loading still reports its version.
  - A client built for protocol `c` works with the mod when `api >= c` and `minClient <= c`. It sends `hello` before anything else and nothing else until that holds. A mod from before `hello` answers it 404 `unknown-op`: a mod too old.
  - Never changes, whatever `api` says: the pipe name prefix `PlaymeowValueTable-`; one JSON line `{op, args}` in and one line `{status, body}` out; the error body `{error, message?}`; the codes answered before dispatch (`bad-json`, `bad-request`, `game-busy`); the op name `hello` and its three keys with their types. Everything else, `state` included, evolves with `api`.
- **Titles and write sources.** A prefix on `TextAsset.DecodeString` reads the game JSON in place, once. It is recognised by the head `{"app":` and a size over 1 MB. The prefix takes:
  - table and field titles, from the `db` section;
  - a single streaming pass over every bind job, grouped per field by `FormulaClassifier`.

  If capture fails, the UI shows raw keys with a banner.
- **Transforms.** A field's `Transform` holds one source filter (`Excluded`) and one effect, a `Multiplier` or a `Script` (`IEffect`). A `Db.RunJob` prefix classifies `job.from.from` and asks the transform whether it applies: the source is not excluded and the effect can act on it. The postfix reads the value the engine committed (`next`), asks the effect for the target, and re-sets it through `Db.Set`.
  - API: the `transform` op takes `{field, excluded?, multiplier?: {inc, dec}}` or `{field, excluded?, script?}`. Both effects is `bad-request`; no effect, an empty multiplier or a blank script removes the field's transform. A script compiles on save (`bad-script` 400 with the message, `no-script-engine` 503). `values.transforms` maps each field to `{excluded, appliesToNone, multiplier, script}`, exactly one effect non-null.
  - `appliesToNone`: the field has indexed write sources and the transform applies to none of them (all excluded, a multiplier on a field that is only ever set outright, or an inactive script). It is computed in the mod because only the mod has every field's source index and the filter itself; false when the game JSON was not indexed.
  - Panel writes (`set`) go through `Db.Set` only, so no transform touches them.
  - Shared tail: a target equal to `next` writes nothing and leaves the carry alone. Otherwise the change from `old` is capped at ±1e15, integer fields take the whole part and carry the fraction per path, the result is clamped to int range and written as a plain string (`Db.Set` keeps only the leading digits of an integer string). `Db.Set` itself clamps every write to the schema min/max.
  - The carry resets on load, new game, clear-all, absolute writes and whenever the field's transform changes.
  - `RunDbOperation` writes are never modified; neither are locked cells or CG playback.
- **Multipliers.** Only `=${self} ± …` writes count, with self appearing exactly once at the head: a multiplier never acts on `absolute`, excluded or not. Everything else passes through: resets, recomputations, `*`, copies between rows. The target is `old + delta × modifier`; direction comes from the actual sign of the delta, and a blank modifier leaves the value untouched.
- **Scripts.** One DynamicExpresso C# expression per field, compiled when saved (`transform` op); a compile error or a non-numeric result type is rejected with the message.
  - Runs on every RunJob write of the field whose source is not excluded, `absolute` (resets and recomputations) included unless excluded, and also when `delta` is 0. The app starts a new script with `absolute` excluded; the mod stores the filter it is sent.
  - Variables `old`, `next`, `delta`, `source` (source key; `absolute` for non-relative writes), `row` (row id string). Functions `get("db.<table>.<field>.<row>")` (cell paths only; the cell being written reads as `next`), `field("<field>")` (same row), `Math.*`. Assignment, `System.*`, `Convert`, `Enumerable` and reflection are unavailable.
  - An exception, a missing or non-numeric cell, or a non-finite result keeps the game's value, counts an error on the script and logs each distinct message once.
  - DynamicExpresso is loaded lazily, only by `ScriptCompiler` in `Transforms.cs`; no other type has DE types in its fields, signatures or catch clauses. If it fails to load, `state.scriptEngineError` says why, scripts are inactive, and everything else keeps working.
- **Source key.** The operator plus the referenced `table.field`s, or `const`. The same function serves the load-time index and the runtime hook.
- **Locks and write log.** Both live in `Db.Set` hooks and cover `db.*` only. Locks don't apply to the plugin's own writes or during CG playback. A transform's rewrite folds into the game's log entry as its final value; when the game's write changed nothing, it is logged on its own with the job's source.
  - Log entry `origin`: `game`, `rule` (a transform's rewrite) or `ui` (a `set`). `client` is who sent a `set`, `app` or `mcp`, and null for the other origins.
- **Direct set.** `set {path, value, client}`: `client` is required, `"app"` or `"mcp"` (`bad-client` otherwise). Setting a locked cell also moves its lock to the new value.
- **Pins.** `pin {path, on}` is idempotent; a change saves the pins file and bumps the revision, a request that changes nothing does neither. Pinning needs an existing `db.*` cell of any type (`not-ready`, `bad-path`); unpinning takes any path, so a pin whose cell no longer exists can be removed. `values.pins` lists them in pin order; a `values` that is not ready has none.
- **Value table translation.** The user-facing names are `names` (the data file, the interchange format `playmeow-names`, the MCP tools `export_names` / `import_names`); the pipe op `titles`, `values.titles` and the code keep the game data model's word. `titles {entries: {"<original>": "<translation>" | null}}` merges a batch: a null or blank translation deletes the entry, others are stored trimmed. Originals must be non-empty strings and translations strings or null, at most 200 characters after trimming (`Titles.MaxLength`); anything else fails the whole batch with `bad-request` naming the entry. Idempotent: a change saves the names file and bumps the revision, a batch that changes nothing does neither. Replies `{titles}`; `values.titles` carries the dictionary, and a `values` that is not ready has none.
  - The mod keeps no ids and no record of where a title appears: a renamed original simply stops matching, and the clients show the original. They translate titles in their own views, export and import an interchange file (`shared/titles.ts`), and send only entries that match a title of this game or delete a stored one.
  - Batching: a request over 64 KB is dropped, so clients split an import into batches under that (`titleBatches`). Each batch is applied on its own; a failed batch leaves the earlier ones applied.
- **Lifecycle.** `Db.LoadByApp` (load and CG replay) and `Db.Install` (new game) mark the data ready and bump the epoch; `LocalDb.Init` (clear-all) marks it not ready. `LoadByApp` also runs while the title screen loads, so ready means "db readable", not "a save is loaded"; the app labels it 遊戲資料已就緒. `values` carries the epoch, so a client's scan becomes stale when it changes.
- **Revision.** `DataFile.Revision` is bumped by every saved change to any data file (transforms, locks, pins, names), whichever client made it; a failed or refused save, removing a transform that is not there, or a `pin` or `titles` that changes nothing does not, while every `lock` request saves and bumps it, even one that changes nothing. A script's run status (`errors`, `lastError`) is not a setting and does not bump it. `state` and `values` both carry it, `values` reading its own copy, so the app reloads `values` when the two differ and a snapshot taken mid-change converges on the next poll.
- **Reads.** `Db.GetDao("db", table).Get()` returns live engine objects. Copy them to strings only; never mutate them.
- **Transform granularity.** Transforms apply per `table.field`, across all rows.

## Known limits
- Any other runtime version needs its own check: hook signatures and the game JSON shape can differ.
- Exclusive fullscreen plus alt-tab to the app is untested. Windowed or borderless mode, or a second screen, works.
- Locks take effect on the next write to the cell, not immediately after a load.
