**English** | [繁體中文](README.zh-TW.md) | [日本語](README.ja.md) | [한국어](README.ko.md)

# Playmeow Value Table

A BepInEx 6 mod plus a Windows desktop app for games built on the Playmeow engine (Unity IL2CPP). The mod exposes the game's value tables to the app while the game runs; the app lets you browse and change them.

![The app on the values tab](docs/screenshot.png)

The app's interface is in English, Traditional Chinese and Japanese. It follows the system language (any other language shows English) and can be switched at the top right.

## Features

- **Value tables**: browse every table of the game's database live, with the game's own table and field names.
- **Set and lock**: set a cell to a value, or lock it so the game cannot change it.
- **Per-field transforms**: change how the game writes a field, for every row of that field:
  - a **multiplier** on increases and/or decreases (e.g. every money gain ×10). Only "current value ± something" changes are multiplied; writes that set, recompute or multiply the value are left alone;
  - or a **script**: a C# expression whose result is written instead, e.g. `old + delta * 2` or `Math.Max(next, old)`. It can read `old`, `next`, `delta`, `source`, `row`, other cells and `Math.*`.
  - Each transform applies only to the write sources (the game formulas that write the field) you leave selected.
- **Value table translation**: the value table's names (tables, fields and rows) are in the game's own language. Copy them out as a JSON file, translate it yourself or with an AI, and paste it back; the app then shows the translated names (switchable back to the original names).
- **Write log**: a live list of the game's writes, with old → new value and the formula that wrote it.
- **Scan**: Cheat Engine-style search for the cell behind a number you see in the game: start, change the number in the game, then narrow down (changed, increased, decreased, equal to, …).
- **MCP server**: an [MCP](https://modelcontextprotocol.io) server for AI assistants such as Claude. It can list running games, search values, inspect a field, show its write sources, read the write log and scan for a value by its changes, and it can set, lock and pin cells, set a field's multiplier or script, and export and import value table translations (so an AI can translate the value table's names for you).

## Requirements

- Windows x64.
- [BepInEx 6.0.0-be.793, Unity IL2CPP, win-x64](https://builds.bepinex.dev/projects/bepinex_be/793/BepInEx-Unity.IL2CPP-win-x64-6.0.0-be.793%2Bdbc82f0.zip) (from [BepInEx bleeding-edge builds](https://builds.bepinex.dev/projects/bepinex_be)). The `with-BepInEx` package already contains it.
- Microsoft Edge WebView2 Runtime, preinstalled on Windows 10 and 11.
- Node.js 22 or later, only for the MCP server.

## Install

Back up your saves first (see [Safety](#safety)). Then pick one package from the release:

- **The game has no BepInEx yet**: extract `PlaymeowValueTable-v0.1.0-with-BepInEx.zip` into the game folder (the folder with the game's `.exe`). It contains the official BepInEx be.793 build, unmodified, plus the mod.
- **BepInEx 6 be.793 is already installed**: extract `PlaymeowValueTable-v0.1.0-mod.zip` into the game folder. It only adds `BepInEx\plugins\PlaymeowValueTable\`.

> [!WARNING]
> Do not extract the `with-BepInEx` package over an existing BepInEx install: it overwrites BepInEx's core files and `doorstop_config.ini`.

To install BepInEx yourself instead: extract the BepInEx build linked above into the game folder, start the game once and close it, then use the mod-only package.

Start the game. The first start with BepInEx takes longer while BepInEx generates its files; a BepInEx console window opens next to the game, and it prints `Value table pipe: …` once the mod is loaded.

## Use

1. Start the game.
2. Run `PlaymeowValueTable-v0.1.0-app-win-x64.exe`. It is a portable exe; there is nothing to install.
3. Pick the game from the drop-down at the top. The status reads "Game data ready" once the values can be read, which is already the case on the title screen.

The app has three tabs: Values, Scan and Write log. Select a cell to set, lock or transform it in the panel on the right.

Transforms and locks are stored per game in `<game folder>\BepInEx\config\PlaymeowValueTable.data.json`, pins in `PlaymeowValueTable.pins.json` and value table translations in `PlaymeowValueTable.titles.json` next to it.

## Uninstall

Delete the `BepInEx\plugins\PlaymeowValueTable\` folder. To also drop your transforms, locks, pins and value table translations, delete `BepInEx\config\PlaymeowValueTable.data.json`, `PlaymeowValueTable.pins.json` and `PlaymeowValueTable.titles.json`.

To remove BepInEx installed by the `with-BepInEx` package, also delete `BepInEx\`, `dotnet\`, `licenses\`, `winhttp.dll`, `doorstop_config.ini`, `.doorstop_version` and `changelog.txt` from the game folder.

## Tested games

| Game | Steam app id | Playmeow runtime | Unity | BepInEx |
|---|---|---|---|---|
| Cao Cao's Ambition--A Harem of MILFs | [3436160](https://store.steampowered.com/app/3436160/) | 0.14.19 | 2021.3.45f2c1 | 6.0.0-be.793 |
| Girl in Crimson Dress - Tales of the demons in the mountain | [2564100](https://store.steampowered.com/app/2564100/) | 0.14.19 | 2021.3.45f2c1 | 6.0.0-be.793 |

Other Playmeow games on runtime 0.14.19 will probably work, but are untested. Other runtime versions are untested: the mod hooks engine methods, and their signatures or the game data's shape can differ between versions.

To check a game's runtime version, open `<game folder>\<Game>_Data\StreamingAssets\version.txt`; the `BuildVersion` line is the runtime version.

## Safety

- **Back up your saves before you start.**
- The mod never writes save files, but the game saves the values you change (and anything a transform changes) like any other value.
- Removing the mod stops all its effects, but values already changed stay in your save.

## Known limits

- Exclusive fullscreen with alt-tab to the app is untested; windowed, borderless or a second screen works.
- A lock takes effect on the next write to the cell, not immediately after a load.
- A transform applies to a whole field, across all rows.

## The app exe is unsigned

Windows SmartScreen may warn when you first run it. Choose **More info**, then **Run anyway**. Check the download against `SHA256SUMS.txt` from the release:

```powershell
Get-FileHash .\PlaymeowValueTable-v0.1.0-app-win-x64.exe -Algorithm SHA256
```

## MCP server

Extract `PlaymeowValueTable-v0.1.0-mcp.zip` anywhere and register its `server.mjs`. For Claude Code:

```
claude mcp add -s user playmeow -- node <path>\server.mjs
```

The zip's README also shows the Claude Desktop setup. Read tools: `list_games`, `find_values`, `inspect_field`, `field_sources`, `write_log`, `scan` and `export_titles`. Write tools: `set_transform`, `set_value`, `set_lock`, `pin` and `import_titles`. They need a running game with the mod.

## Building from source

**Mod** (`PlaymeowValueTable\`): the .NET SDK pinned in `global.json` (7.0.410 or a later 7.0 SDK).

```
cd PlaymeowValueTable
dotnet build -c Release -p:GameInteropDir=<game folder>\BepInEx\interop
```

BepInEx generates the `interop` folder on the game's first run with BepInEx; any game on the same runtime works. The output is `bin\Release\net6.0\PlaymeowValueTable.dll` and `DynamicExpresso.Core.dll`; copy both to `<game folder>\BepInEx\plugins\PlaymeowValueTable\`.

**App and MCP server** (`PlaymeowValueTableApp\`): Node.js 22.22.3+, 24.15+ or 26+ (Angular's requirement) and the Rust toolchain (stable, MSVC) with the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```
cd PlaymeowValueTableApp
npm ci
npm run build
```

`npm run build` runs `build:ui` (Angular), `build:mcp` (the MCP bundle, `mcp\dist\server.mjs`) and `build:app` (`cargo build --release`, giving `src-tauri\target\release\playmeow-value-table.exe`). `npm run build:mcp` builds the MCP server alone.

## Disclaimer

This project is not affiliated with Playmeow or any game publisher. Use it at your own risk.

## License

[MIT](LICENSE). Third-party components and their licenses: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
