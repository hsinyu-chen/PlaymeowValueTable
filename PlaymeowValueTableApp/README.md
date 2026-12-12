# Playmeow Value Table app

Desktop UI (Tauri 2 + Angular) and an MCP server for the PlaymeowValueTable BepInEx mod (`..\PlaymeowValueTable`).

- `src\` — Angular app; `src-tauri\` — Rust shell (lists the mod's pipes and passes request lines through).
- `shared\` — pure TypeScript used by both the app and the MCP server (titles and their translations, the value table translation file, filters, scan engine, the transform editing policy). It returns codes and structured data; each client words them in its own text table (`src\app\texts.ts`, `mcp\src\texts.ts`).
- `mcp\` — MCP server over stdio, bundled into `mcp\dist\server.mjs`.
- The mod's pipe ops and their shapes are typed in `shared\api.ts`. Writes are `set`, `lock`, `pin`, `titles` (value table translations, `values.titles`; saved in the mod's `.names.json`) and `transform`: one multiplier or script per field behind one source filter, listed in `values.transforms` (details in `..\PlaymeowValueTable\NOTES.md`). Pins live in the mod (`values.pins`); pins an older app kept in localStorage move there on the first connection.
- Version check: the mod, the app and the MCP server are separate downloads. Before any other op each client sends `hello` once per game and checks it with `shared\compat.ts` against `CLIENT_API`, the protocol version this tree is built for (bump it with the mod's `api`; rules in `..\PlaymeowValueTable\NOTES.md`, "Protocol version"). A mod that is too old, one that needs a newer client, or an unreadable reply stops the client with a message naming both versions and the side to update; a busy or unreachable game is asked again.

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

Read tools: `list_games` (with each game's mod version and compatibility once a tool has talked to it; it does not contact the games), `find_values` (grouped by field), `inspect_field`, `field_sources`, `write_log`, `scan` (paged), `export_names` (the value table translation file, paged). Write tools: `set_transform` (partial update through the shared transform policy; source choices are refused when the game JSON was not indexed), `set_value` (sends `client: "mcp"`), `set_lock`, `pin`, `import_names` (a value table translation file or a plain object, through the shared parser, in batches). Read tools show a translated name as "<translation> (<original>)". Its text is English (`mcp\src\texts.ts`).

## Testing with CDP

- Set `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333` before starting the exe to drive the WebView over CDP.
- A synthetic `element.click()` carries no user activation, so `navigator.clipboard.writeText` raises a WebView2 permission prompt, and an Allow is saved in the app's WebView2 profile. Stub `navigator.clipboard.writeText` in the page and assert its argument instead. (`navigator.permissions.query` reports `clipboard-write: granted`, so real clicks need no prompt.)
- Against a running game, send read-only ops only (`hello`, `state`, `values`, `log`, `sources`); exercise writes against a fake pipe server.
