# Playmeow Value Table app

Desktop UI (Tauri 2 + Angular) and a read-only MCP server for the PlaymeowValueTable BepInEx mod (`..\PlaymeowValueTable`).

- `src\` — Angular app; `src-tauri\` — Rust shell (lists the mod's pipes and passes request lines through).
- `shared\` — pure TypeScript used by both the app and the MCP server (titles, filters, scan engine).
- `mcp\` — MCP server over stdio, bundled into `mcp\dist\server.mjs`.

## Build

```
npm install
npm run build
```

`build` runs the Angular production build (`dist\`), the MCP bundle and `cargo build --release --manifest-path src-tauri/Cargo.toml`.

## Run

`src-tauri\target\release\playmeow-value-table.exe`. It lists running games by pipe name and connects when one runs.

## MCP

The bundle needs only Node 22, no `node_modules`. Register it for Claude Code:

```
claude mcp add -s user playmeow -- node H:\ModWorks\Playmeow\PlaymeowValueTableApp\mcp\dist\server.mjs
```

Its tools are read-only: `list_games`, `find_values`, `field_sources`, `write_log`, `scan`.
