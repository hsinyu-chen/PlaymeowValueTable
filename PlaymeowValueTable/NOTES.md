# PlaymeowValueTable

A generic BepInEx 6 IL2CPP plugin for Playmeow-engine games (runtime `StreamingAssets\version.txt` `BuildVersion 0.14.19`). It serves a JSON API on a named pipe; the desktop app in `..\PlaymeowValueTableApp` (Tauri) is the UI. Features:
- **Value table**: every game db value, with titles.
- **Scan**: Cheat Engine-style narrowing. Each client (app, MCP) owns its scan and compares its own `values` snapshots; the mod keeps no scan state.
- **Write log**: a live log of db writes.
- **Per-field rules**: increase ×a / decrease ×b, applied to the change.
- **Locks and direct set**.

Target games: s17 (CaoCaosAmbition, where development happens) and 紅衣少女, which runs the same runtime build but is untested.

## Build / deploy
- Build: `dotnet build -c Release`. It compiles against s17's `BepInEx\interop`.
- Deploy: copy `bin\Release\net6.0\PlaymeowValueTable.dll` to `<game>\BepInEx\plugins\`.
- App: `npm install` then `npm run build` in `..\PlaymeowValueTableApp` (Angular build, MCP bundle, then `cargo build --release --manifest-path src-tauri/Cargo.toml`). Run `src-tauri\target\release\playmeow-value-table.exe`; it lists running games by pipe name.
- MCP: `..\PlaymeowValueTableApp\mcp\dist\server.mjs`, read-only tools over the same pipe; `..\PlaymeowValueTableApp\README.md` has the registration command.
- Pipe: `\\.\pipe\PlaymeowValueTable-<ProcessName>-<pid>`, printed in the BepInEx console.
- Rules and locks: stored in `BepInEx\config\PlaymeowValueTable.cfg` under `[Data]`, so each game keeps its own.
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
- **Modifiers.** A `Db.RunJob` prefix classifies `job.from.from`:
  - Only `=${self} ± …` counts, with self appearing exactly once at the head. Everything else passes through: resets, recomputations, `*`, copies between rows.
  - The postfix reads the committed value and re-sets `old + delta × modifier` through `Db.Set`.
  - Direction comes from the actual sign of the delta. A blank modifier leaves the value untouched.
  - Integer fields carry the fractional remainder per path. It resets on load, new game, clear-all and absolute writes.
  - Values are always written as plain integer strings, because `Db.Set` keeps only the leading digits.
  - `RunDbOperation` writes are never modified.
- **Source key.** The operator plus the referenced `table.field`s, or `const`. The same function serves the load-time index and the runtime hook.
- **Locks and write log.** Both live in `Db.Set` hooks and cover `db.*` only. Locks don't apply to the plugin's own writes or during CG playback.
- **Lifecycle.** `Db.LoadByApp` (load and CG replay) and `Db.Install` (new game) mark the data ready and bump the epoch; `LocalDb.Init` (clear-all) marks it not ready. `LoadByApp` also runs while the title screen loads, so ready means "db readable", not "a save is loaded"; the app labels it 遊戲資料已就緒. `values` carries the epoch, so a client's scan becomes stale when it changes.
- **Reads.** `Db.GetDao("db", table).Get()` returns live engine objects. Copy them to strings only; never mutate them.
- **Rule granularity.** Rules apply per `table.field`, across all rows.

## Known limits
- Any other runtime version needs its own check: hook signatures and the game JSON shape can differ.
- Exclusive fullscreen plus alt-tab to the app is untested. Windowed or borderless mode, or a second screen, works.
- Locks take effect on the next write to the cell, not immediately after a load.
