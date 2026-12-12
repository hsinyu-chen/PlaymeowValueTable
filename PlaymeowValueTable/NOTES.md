# PlaymeowValueTable

A generic BepInEx 6 IL2CPP plugin for Playmeow-engine games (runtime `StreamingAssets\version.txt` `BuildVersion 0.14.19`). It serves a JSON API on a named pipe; the desktop app in `..\PlaymeowValueTableApp` (Tauri) is the UI. Features:
- **Value table**: every game db value, with titles.
- **Scan**: Cheat Engine-style narrowing. Each client (app, MCP) owns its scan and compares its own `values` snapshots; the mod keeps no scan state.
- **Write log**: a live log of db writes.
- **Per-field rules**: a multiplier (increase ×a / decrease ×b, applied to the change) or a script (a C# expression whose value is written). A field has one or the other.
- **Locks and direct set**.

Target games: s17 (CaoCaosAmbition, where development happens) and 紅衣少女, which runs the same runtime build but is untested.

## Build / deploy
- Build: `dotnet build -c Release`. It compiles against s17's `BepInEx\interop`.
- Deploy: copy `PlaymeowValueTable.dll` and `DynamicExpresso.Core.dll` from `bin\Release\net6.0\` to `<game>\BepInEx\plugins\PlaymeowValueTable\`. Without `DynamicExpresso.Core.dll` the plugin still runs; only scripts are inactive.
- App: `npm install` then `npm run build` in `..\PlaymeowValueTableApp` (Angular build, MCP bundle, then `cargo build --release --manifest-path src-tauri/Cargo.toml`). Run `src-tauri\target\release\playmeow-value-table.exe`; it lists running games by pipe name.
- MCP: `..\PlaymeowValueTableApp\mcp\dist\server.mjs`, read-only tools over the same pipe; `..\PlaymeowValueTableApp\README.md` has the registration command.
- Pipe: `\\.\pipe\PlaymeowValueTable-<ProcessName>-<pid>`, printed in the BepInEx console.
- Multipliers, scripts and locks: stored in `BepInEx\config\PlaymeowValueTable.data.json`, so each game keeps its own.
  - Written atomically (temp file, flush, move) before memory changes; a failed save leaves the old state.
  - A missing file is empty. A file that does not parse is renamed to `.bad-<timestamp>` and the plugin starts empty.
  - A field saved with both a multiplier and a script keeps the multiplier; the script stays saved but inactive.
- Saves: back up before testing. Any value written through the plugin lands in the save 0.3–3 s later.

## Design (decided 2026-12-12)
- **UI.** Out of process, because IMGUI is stripped in these builds. The Tauri app's Rust side (`src-tauri`) only lists pipes and passes request lines through; all UI logic is in the Angular app (`src`), with titles, filters and the scan engine in `shared`, which the MCP server (`mcp`) uses too.
- **Transport.** A named pipe with `PipeOptions.CurrentUserOnly`: other Windows accounts cannot open it. A remote machine would need this account's credentials.
  - Protocol: one connection per request. The client sends one JSON line `{op, args}` and gets one line `{status, body}`.
  - Requests over 64 KB are dropped without a reply, because the client is still blocked writing. Reads and writes time out after 5 s.
  - Requests run on the Unity main thread. Work still queued after a 3 s timeout is cancelled and never runs late.
- **Titles and write sources.** A prefix on `TextAsset.DecodeString` reads the game JSON in place, once. It is recognised by the head `{"app":` and a size over 1 MB. The prefix takes:
  - table and field titles, from the `db` section;
  - a single streaming pass over every bind job, grouped per field by `FormulaClassifier`.

  If capture fails, the UI shows raw keys with a banner.
- **Transforms.** A field's multiplier (`Rule`) or script (`Script`) implements `ITransform`. A `Db.RunJob` prefix classifies `job.from.from` and asks the transform whether it applies; the postfix reads the value the engine committed (`next`), asks the transform for the target, and re-sets it through `Db.Set`.
  - Shared tail: a target equal to `next` writes nothing and leaves the carry alone. Otherwise the change from `old` is capped at ±1e15, integer fields take the whole part and carry the fraction per path, the result is clamped to int range and written as a plain string (`Db.Set` keeps only the leading digits of an integer string). `Db.Set` itself clamps every write to the schema min/max.
  - The carry resets on load, new game, clear-all, absolute writes and whenever the field's multiplier or script changes.
  - `RunDbOperation` writes are never modified; neither are locked cells or CG playback.
- **Multipliers.** Only `=${self} ± …` writes count, with self appearing exactly once at the head. Everything else passes through: resets, recomputations, `*`, copies between rows. The target is `old + delta × modifier`; direction comes from the actual sign of the delta, and a blank modifier leaves the value untouched.
- **Scripts.** One DynamicExpresso C# expression per field, compiled when saved (`script` op); a compile error or a non-numeric result type is rejected with the message.
  - Runs on every RunJob write of the field, including resets and recomputations, and also when `delta` is 0.
  - Variables `old`, `next`, `delta`, `source` (source key; `absolute` for non-relative writes), `row` (row id string). Functions `get("db.<table>.<field>.<row>")` (cell paths only; the cell being written reads as `next`), `field("<field>")` (same row), `Math.*`. Assignment, `System.*`, `Convert`, `Enumerable` and reflection are unavailable.
  - An exception, a missing or non-numeric cell, or a non-finite result keeps the game's value, counts an error on the script and logs each distinct message once.
  - DynamicExpresso is loaded lazily, only by `ScriptCompiler` in `Transforms.cs`; no other type has DE types in its fields, signatures or catch clauses. If it fails to load, `state.scriptEngineError` says why, scripts are inactive, and everything else keeps working.
- **Source key.** The operator plus the referenced `table.field`s, or `const`. The same function serves the load-time index and the runtime hook.
- **Locks and write log.** Both live in `Db.Set` hooks and cover `db.*` only. Locks don't apply to the plugin's own writes or during CG playback. A transform's rewrite folds into the game's log entry as its final value; when the game's write changed nothing, it is logged on its own with the job's source.
- **Lifecycle.** `Db.LoadByApp` (load and CG replay) and `Db.Install` (new game) mark the data ready and bump the epoch; `LocalDb.Init` (clear-all) marks it not ready. `LoadByApp` also runs while the title screen loads, so ready means "db readable", not "a save is loaded"; the app labels it 遊戲資料已就緒. `values` carries the epoch, so a client's scan becomes stale when it changes.
- **Reads.** `Db.GetDao("db", table).Get()` returns live engine objects. Copy them to strings only; never mutate them.
- **Rule granularity.** Multipliers and scripts apply per `table.field`, across all rows.

## Known limits
- Any other runtime version needs its own check: hook signatures and the game JSON shape can differ.
- Exclusive fullscreen plus alt-tab to the app is untested. Windowed or borderless mode, or a second screen, works.
- Locks take effect on the next write to the cell, not immediately after a load.
