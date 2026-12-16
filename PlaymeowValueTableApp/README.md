# Playmeow Value Table app

Desktop UI (Tauri 2 + Angular) and an MCP server for the PlaymeowValueTable BepInEx mod (`..\PlaymeowValueTable`).

- `src\` — Angular app; `src-tauri\` — Rust shell (lists the mod's pipes and passes request lines through).
- `shared\` — pure TypeScript used by both the app and the MCP server (titles and their translations, the value table translation file, filters, scan engine, the transform editing policy). It returns codes and structured data; each client words them in its own text table (`src\app\texts.ts`, `mcp\src\texts.ts`).
- `mcp\` — MCP server over stdio, bundled into `mcp\dist\server.mjs`.
- The mod's pipe ops and their shapes are typed in `shared\api.ts`. Writes are `set`, `lock`, `pin`, `enable` (switches a saved transform on or off), `titles` (value table translations, `values.titles`; saved in the mod's `.names.json`) and `transform`: one multiplier or script behind one source filter, for a field (`values.transforms`) or for one cell (`values.cellTransforms`), a cell's enabled one replacing its field's there (details in `..\PlaymeowValueTable\NOTES.md`; `governingTransform` in `shared\values.ts` says which one acts on a cell). Pins live in the mod (`values.pins`); pins an older app kept in localStorage move there on the first connection.
- Version check: the mod, the app and the MCP server are separate downloads. Before any other op each client sends `hello` once per game and checks it with `shared\compat.ts` against `CLIENT_API`, the protocol version this tree is built for (bump it with the mod's `api`; rules in `..\PlaymeowValueTable\NOTES.md`, "Protocol version"). A mod that is too old, one that needs a newer client, or an unreadable reply stops the client with a message naming both versions and the side to update; a busy or unreachable game is asked again. A game whose engine the mod does not support (`state.engine.supported` false; the mod patched nothing) stops the app with a banner naming the mod's reason or the missing game methods, and the MCP tools with the mod's `engine-unsupported` error.

## Build

```
npm install
npm run build
```

`build` runs the Angular production build (`dist\`), the MCP bundle and `cargo build --release --manifest-path src-tauri/Cargo.toml`.

Build notes:
- The release version is `version` in `package.json`: `src-tauri\tauri.conf.json` names that file as its `version`, the MCP bundle imports it, and the mod's csproj reads it. Change it with `npm version <version> --no-git-tag-version`, which keeps `package-lock.json` in step; the root READMEs name the release files and change by hand.
- `src-tauri\capabilities\` must exist, even empty (the app's commands need no capability). Git does not keep empty folders, so create it after a fresh clone; without it every cargo build reruns the Tauri build script (about 28 s instead of under 1 s).
- `src-tauri\build.rs` declares `cargo:rerun-if-changed=../dist`, so a new file in the Angular output rebuilds the embedded assets.
- CSP: Tauri inserts a nonce into `style-src`, and with a nonce present the browser ignores `'unsafe-inline'`, which Angular's inline component styles need. `dangerousDisableAssetCspModification: ["style-src"]` stops the nonce for styles only; script hashes and nonces stay.

## Languages

The UI is in Traditional Chinese (the source text), English and Japanese, through `@angular/localize` with runtime translations. `src\main.ts` picks the language (`src\language.ts`: the choice saved by the header's language selector, else the first of `navigator.languages` the UI has, any `zh-*` being zh-TW, else English), loads its translation map, sets `<html lang>` and only then imports the app, whose modules translate their texts as they load. The maps are `src\locale\messages.en.json` and `messages.ja.json`, reached by `import()`: the CSP blocks fetching files from `dist`. Game data (table, field and row names, values) is never translated by the app. The MCP server's text stays English only (`mcp\src\texts.ts`).

Changing or adding UI text:

1. Mark it in the source in zh-TW: `i18n` / `i18n-<attribute>` in templates, `` $localize`…` `` in TS. A message's id is a hash of its zh-TW text (plus its meaning, `i18n="meaning|description"`), so editing the text makes a new message.
2. `npm run i18n:extract` rewrites `src\locale\messages.json`, the zh-TW catalogue of every message (`ng extract-i18n`, JSON format). Keep it in the repo.
3. Translate: add each new id to `messages.en.json` and `messages.ja.json` with the same `{$…}` placeholders, and drop ids that left the catalogue. Use the terms of the root READMEs.
4. `npm run i18n:check` builds the `i18n-check` configuration (localised to en and ja, `i18nMissingTranslation: "error"`, output in `dist-i18n-check\`, never shipped); it fails on any message without an English or Japanese translation.

## Run

`src-tauri\target\release\playmeow-value-table.exe`. It lists running games by pipe name and connects when one runs.

## MCP

The bundle needs only Node 22 or later (its esbuild target), no `node_modules`. Register it for Claude Code:

```
claude mcp add -s user playmeow -- node <repo>\PlaymeowValueTableApp\mcp\dist\server.mjs
```

Read tools: `list_games` (with each game's mod version and compatibility once a tool has talked to it; it does not contact the games), `find_values` (grouped by field), `inspect_field`, `field_sources`, `write_log`, `scan` (paged), `export_names` (the value table translation file, paged). Write tools: `set_transform` (a field or a cell; partial update through the shared transform policy; source choices are refused when the game JSON was not indexed), `set_value` (sends `client: "mcp"`), `set_lock`, `pin`, `import_names` (a value table translation file or a plain object, through the shared parser, in batches). Read tools show a translated name as "<translation> (<original>)". Its text is English (`mcp\src\texts.ts`). `mcp\README.md` is the user guide shipped in the MCP zip; keep its tool list in step with `mcp\src\server.ts`.


## Release

1. Set the release version: `npm version <version> --no-git-tag-version`, change the release file names in the root READMEs, and write `..\docs\releases\v<version>.md` (the GitHub release notes).
2. From the repository root, with PowerShell 7.2 or later, .NET SDK, Node.js and Rust as for a build:

   ```
   pwsh tools\release.ps1 -AssemblyCSharpInteropDir <AssemblyCSharp family game>\BepInEx\interop -RenderInteropDir <Render family game>\BepInEx\interop -RenderJsonInteropDir <RenderJson family game>\BepInEx\interop -BepInExZip <path>\BepInEx-Unity.IL2CPP-win-x64-6.0.0-be.793+dbc82f0.zip
   ```

   One interop folder is required per engine family in `..\PlaymeowValueTable\Adapters\families.json`, as `-<id>InteropDir` (`..\PlaymeowValueTable\NOTES.md`, "Engine families"): `-AssemblyCSharpInteropDir` from a game whose engine types are in `Assembly-CSharp.dll` (Cao Cao's Ambition--A Harem of MILFs, Girl in Crimson Dress - Tales of the demons in the mountain, Demon Maiden and Slave Summoning), `-RenderInteropDir` from one with typed schema structs in `Render.dll` (Liu Shan Maker, The city of eyes and the girl in dreamland, Border Conqueror), `-RenderJsonInteropDir` from one that keeps its schema as JObjects in `Render.dll` (MILF Conditioning); the mod build stops when a folder's db assembly lacks its family's marker type, and the script prints the build's error lines before it stops. Without `-BepInExZip`, the BepInEx zip is looked up by that name in the folder named by the environment variable `BEPINEX_STASH`. The script runs `npm run i18n:check`, builds the mod (core and every engine adapter), the app and the MCP bundle (logs in `release\logs\`), stages the release files in `release\v<version>\` (replacing what is there), writes `SHA256SUMS.txt`, and verifies them: the version in the plugin dll, the exe and the MCP server's `initialize` reply; core referencing no engine family's assembly and each adapter referencing core and its own family's only; each zip holding exactly its source files (the mod: core, every adapter, DynamicExpresso, LICENSE, THIRD-PARTY-NOTICES.md); the with-BepInEx package being the official BepInEx zip unchanged plus exactly the mod and `licenses\bepinex\`; and `SHA256SUMS.txt`. A failed build or staging step stops it; the checks all run, and it fails at the end if any of them failed.
3. Check against real games by hand, after backing up each game's `BepInEx\config\PlaymeowValueTable.*` and `BepInEx\plugins\PlaymeowValueTable\` (never its saves):
   - Install the mod zip's contents into each tested game, at least one per engine family, and start it once to the title screen: the BepInEx log shows `PlaymeowValueTable <version>` loaded with no errors and `Engine family <family>, adapter PlaymeowValueTable.Engine.<id>: every hook is patched.` with the family's own adapter (a Render game names `Render` or `RenderJson`); a `hello` on the pipe answers the new version and `state.engine.supported` is true; `values` reads; the game's transforms and locks are still loaded.
   - Run the staged exe from `release\v<version>\`: it connects to each game, the header shows the mod version, the language switch works in all three languages, and the WebView console is clean.
   - Extract the mcp zip into an empty folder: `initialize` and `tools/list` over stdio list every tool, and a read-only tool such as `find_values` works against a running game.
   - Close the games with a normal window close (WM_CLOSE to the game window), not a forced kill.
