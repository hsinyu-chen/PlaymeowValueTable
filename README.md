**English** | [繁體中文](README.zh-TW.md) | [日本語](README.ja.md)

# Playmeow Value Table

A BepInEx 6 mod plus a Windows desktop app for games built on the Playmeow engine (Unity IL2CPP). The mod exposes the game's value tables to the app while the game runs; the app lets you browse and change them.

> [!WARNING]
> **Please support the developers.** This tool is for people who own the game and want to play it their way. Please don't use it to rush through a game inside the refund window and then refund it; small studios live on every sale.
>
> Do it anyway, and may your saves never load again and your CG gallery vanish.

> [!WARNING]
> **Spoiler warning:** Table names, field names and keys come straight from the game data and often give the story away: hidden characters, ending conditions, flags for late events. If you haven't finished the game, browse and search with care.
>
> To avoid spoilers, start from the Scan tab and scan for a number you see in the game: Scan is the first tab, and it shows only the cells that match. (A scan started with no number matches every value.)

![The app on the values tab](docs/screenshot.en.png)

The app's interface is in English, Traditional Chinese and Japanese. It follows the system language (any Chinese shows Traditional Chinese, a language other than these three shows English); the language picked at the top right is remembered.

## Features

- **Value tables**: browse every table of the game's database live, with the game's own table and field names.
- **Set and lock**: set a cell to a value, or lock it so the game cannot change it.
- **Pins**: star cells to keep them in the Pinned list above the table list.
- **Field and cell transforms**: change how the game writes a value. A **field transform** applies to every row of a field; a **cell transform** applies to one cell only (e.g. one character's affection) and replaces the field transform there. Either one is:
  - a **multiplier** on increases and/or decreases (e.g. every money gain ×10). Only "current value ± something" changes are multiplied; writes that set, recompute or multiply the value are left alone;
  - or a **script**: a C# expression whose result is written instead, e.g. `old + delta * 2` or `Math.Max(next, old)`. It can read `old`, `next`, `delta`, `source`, `row`, other cells and `Math.*`.
  - Each transform applies only to the write sources (the game formulas that write the field) you leave selected.
  - Any transform can be disabled: it keeps its settings but has no effect (a disabled cell transform leaves its cell to the field transform) until you switch Enabled back on.
- **Value table translation**: the value table's names (tables, fields and rows) are in the game's own language. Copy them out as a JSON file, translate it yourself or with an AI, and paste it back; the app then shows the translated names (switchable back to the original names).
- **Write log**: a live list of the game's writes, with old → new value and the formula that wrote it.
- **Scan**: Cheat Engine-style search for the cell behind a number you see in the game: start, change the number in the game, then narrow down (changed, increased, decreased, equal to, …).
- **MCP server**: an [MCP](https://modelcontextprotocol.io) server for AI assistants such as Claude. It can list running games, search values, inspect a field, show its write sources, read the write log and scan for a value by its changes, and it can set, lock and pin cells, set a multiplier or script for a whole field or a single cell, switch a transform off and on, and export and import value table translations (so an AI can translate the value table's names for you).

## Supported games

| Game | Steam app id | Group | Playmeow runtime | Unity |
|---|---|---|---|---|
| Cao Cao's Ambition--A Harem of MILFs | [3436160](https://store.steampowered.com/app/3436160/) | A | 0.14.19 | 2021.3.45f2c1 |
| Girl in Crimson Dress - Tales of the demons in the mountain | [2564100](https://store.steampowered.com/app/2564100/) | A | 0.14.19 | 2021.3.45f2c1 |
| Fallen Elf Freya | [2651440](https://store.steampowered.com/app/2651440/) | A | 0.14.4 | 2021.3.45f2c1 |
| Demon Maiden and Slave Summoning | [1997460](https://store.steampowered.com/app/1997460/) | B | older (no `version.txt`) | 2021.3.5f1 |
| Liu Shan Maker | [1997480](https://store.steampowered.com/app/1997480/) | C | older (no `version.txt`) | 2021.3.5f1 |
| The city of eyes and the girl in dreamland | [1997420](https://store.steampowered.com/app/1997420/) | C | older (no `version.txt`) | 2021.3.5f1 |
| Border Conqueror | [1820050](https://store.steampowered.com/app/1820050/) | C | older (no `version.txt`) | 2021.3.5f1 |
| MILF Conditioning | [1924680](https://store.steampowered.com/app/1924680/) | D | older (no `version.txt`) | 2021.3.5f1 |

Groups A and B keep the engine in `Assembly-CSharp.dll`, group B on an older runtime; groups C and D keep it in `Render.dll`, group D in an older form that the mod reads differently. The mod carries three adapters, one for A and B, one for C and one for D, and picks the game's own. All eight were checked with BepInEx 6.0.0-be.793.

How far each is tested:

- All eight load the mod, patch every hook, report the engine as supported and read values on the title screen.
- A transform in play (money ×10) was confirmed by playing Cao Cao's Ambition--A Harem of MILFs.
- Transforms in play on the older runtimes (groups B, C and D) are not confirmed by playing yet.

**Other Playmeow games:** the mod checks every game method it needs before it patches anything. When it does not support a game's engine, it patches nothing and the game runs untouched; the app shows a banner saying why, and the MCP tools return the same reason (the mod reports it as `state.engine`). So with another Playmeow game you can just try it.

Playmeow games built with Unity's Mono backend (the game folder has `<Game>_Data\Managed\` and no `GameAssembly.dll`) are not supported: the mod and the BepInEx build it uses are for IL2CPP only.

To see what you have: newer games have `<game folder>\<Game>_Data\StreamingAssets\version.txt`, whose `BuildVersion` line is the runtime version. Group A covers runtimes 0.14.4 to 0.14.19, all with the same engine methods the mod needs, so newer games with this file presumably all work too, though not each one is tested. Older games have no such file, and its absence alone does not tell whether a game is supported; the app's engine check does.

## Requirements

- Windows x64.
- [BepInEx 6.0.0-be.793, Unity IL2CPP, win-x64](https://builds.bepinex.dev/projects/bepinex_be/793/BepInEx-Unity.IL2CPP-win-x64-6.0.0-be.793%2Bdbc82f0.zip) (from [BepInEx bleeding-edge builds](https://builds.bepinex.dev/projects/bepinex_be)). The `with-BepInEx` package already contains it.
- Microsoft Edge WebView2 Runtime, preinstalled on Windows 10 and 11.
- Node.js 22 or later, only for the MCP server.

## Install

Back up your saves first (see [Safety](#safety)). Then pick one package from the release:

- **The game has no BepInEx yet**: extract `PlaymeowValueTable-v0.3.0-with-BepInEx.zip` into the game folder (the folder with the game's `.exe`). It contains the official BepInEx be.793 build, unmodified, plus the mod.
- **BepInEx 6 be.793 is already installed**: extract `PlaymeowValueTable-v0.3.0-mod.zip` into the game folder. It only adds `BepInEx\plugins\PlaymeowValueTable\`.

> [!WARNING]
> Do not extract the `with-BepInEx` package over an existing BepInEx install: it overwrites BepInEx's core files and `doorstop_config.ini`.

To install BepInEx yourself instead: extract the BepInEx build linked above into the game folder, start the game once and close it, then use the mod-only package.

Start the game. The first start with BepInEx takes longer while BepInEx generates its files; a BepInEx console window opens next to the game, and it prints `Value table pipe: …` once the mod is loaded.

## Use

1. Start the game.
2. Run `PlaymeowValueTable-v0.3.0-app-win-x64.exe`. It is a portable exe; there is nothing to install.
3. Pick the game from the drop-down at the top. The status reads "Game data ready" once the values can be read, which is already the case on the title screen. The mod's version is shown next to it.

The app has three tabs: Scan, Values and Write log. Scan opens on first use; after that the app opens on the tab you used last. Select a cell to set, lock or pin it or give it a cell transform in the panel on the right; select a field's name for its field transform, and its column is highlighted in the grid. On the Values tab, the write type filter starts with Recomputed and No writes unchecked: those fields are mostly the game's own flags and easy to break.

Above the table list are two lists, Configured and Pinned, each scrolling on its own under a heading that stays in view; the grid's heading row and row names stay in view too. Field transforms, cell transforms and locks are listed under Configured. Each entry is one row: on the left the pin (cell entries); after the tags, for a transform, the Enabled switch (a filled green dot when on, a hollow one when off; switching it off disables the transform and grays out its tag) and the transform's status; on the right Remove (✕), which deletes everything set on it (a cell entry's transform and lock; pins are left alone). Hover a control for its name. Names too long for their column end in an ellipsis and show in full on hover, and in the side panel when the entry is selected; widening the window gives them more room. A cell or field that is not in the game's current data shows its keys dimmed with a dashed ring (hover it for "Not in the current data"); it cannot be selected, but it can still be disabled or removed.

To translate the value table's names, open **Value table translation** at the top. **Copy to clipboard** copies the names as a JSON file: under `names`, each entry is `"<original>": "<translation>"`, and an empty translation means untranslated. By default it holds only the untranslated names of numeric fields and of the tables and rows that hold them; the options next to the button widen it. Translate the right-hand sides only, keeping every original exactly as it is, then paste the file into the box and choose **Import**. An empty translation never deletes an existing one; to delete a translation, change its right-hand side to `null` (without quotes). **Show translated names** switches between the translations and the original names.

## Where settings are stored

Everything is stored per game install, in `<game folder>\BepInEx\config\`:

- `PlaymeowValueTable.data.json`: transforms and locks;
- `PlaymeowValueTable.pins.json`: pins;
- `PlaymeowValueTable.names.json`: value table translations.

## Versions and compatibility

The app, the mod and the MCP server are separate downloads. Use the files from the same release for all of them. When they do not work together, the app shows a banner instead of the game's values, and the MCP server's tools return an error; both say what to update and show the versions they can read.

## Uninstall

Delete the `BepInEx\plugins\PlaymeowValueTable\` folder. To also drop your transforms, locks, pins and value table translations, delete `BepInEx\config\PlaymeowValueTable.data.json`, `PlaymeowValueTable.pins.json` and `PlaymeowValueTable.names.json`.

To remove BepInEx installed by the `with-BepInEx` package, also delete `BepInEx\`, `dotnet\`, `licenses\bepinex\`, `winhttp.dll`, `doorstop_config.ini`, `.doorstop_version` and `changelog.txt` from the game folder.

## Safety

- **Back up your saves before you start.**
- The mod never writes save files, but the game saves the values you change (and anything a transform changes) like any other value.
- Removing the mod stops all its effects, but values already changed stay in your save.

## Known limits

- Exclusive fullscreen with alt-tab to the app is untested; windowed, borderless or a second screen works.
- A lock takes effect on the next write to the cell, not immediately after a load.
- A row without an `id` is known by its position in the table: if the game deletes a row, a cell transform, lock or pin on a later row moves to the row that takes its place.

## The app exe is unsigned

Windows SmartScreen may warn when you first run it. Choose **More info**, then **Run anyway**. Check the download against `SHA256SUMS.txt` from the release:

```powershell
Get-FileHash .\PlaymeowValueTable-v0.3.0-app-win-x64.exe -Algorithm SHA256
```

## MCP server

Extract `PlaymeowValueTable-v0.3.0-mcp.zip` anywhere and register its `server.mjs`. For Claude Code:

```
claude mcp add -s user playmeow -- node <path>\server.mjs
```

The zip's README also shows the Claude Desktop setup and what each tool does. Read tools: `list_games`, `find_values`, `inspect_field`, `field_sources`, `write_log`, `scan` and `export_names`. Write tools: `set_transform`, `set_value`, `set_lock`, `pin` and `import_names`. They need a running game with the mod. To have the AI translate the value table's names, ask it, for example, to "translate this game's value table into English".

## Building from source

**Mod** (`PlaymeowValueTable\`): the .NET SDK pinned in `global.json` (7.0.410 or a later 7.0 SDK).

```
cd PlaymeowValueTable
dotnet build Adapters\AssemblyCSharp\PlaymeowValueTable.Engine.AssemblyCSharp.csproj -c Release -p:GameInteropDir=<A> -p:AssemblyCSharpInteropDir=<A> -p:RenderInteropDir=<R> -p:RenderJsonInteropDir=<J>
dotnet build Adapters\Render\PlaymeowValueTable.Engine.Render.csproj -c Release -p:GameInteropDir=<A> -p:AssemblyCSharpInteropDir=<A> -p:RenderInteropDir=<R> -p:RenderJsonInteropDir=<J>
dotnet build Adapters\RenderJson\PlaymeowValueTable.Engine.RenderJson.csproj -c Release -p:GameInteropDir=<A> -p:AssemblyCSharpInteropDir=<A> -p:RenderInteropDir=<R> -p:RenderJsonInteropDir=<J>
```

`<A>`, `<R>` and `<J>` are the `BepInEx\interop` folders of three games, one per engine family: `<A>` from a game in group A or B (for example Girl in Crimson Dress - Tales of the demons in the mountain), `<R>` from one in group C (for example Liu Shan Maker), `<J>` from one in group D (MILF Conditioning). An adapter build stops with an error naming its property when the folder is not from a game of that adapter's groups; BepInEx generates the folder on the game's first run with BepInEx. Each adapter build also builds the core. Copy `bin\Release\net6.0\PlaymeowValueTable.dll`, `DynamicExpresso.Core.dll`, and every `Adapters\*\bin\Release\net6.0\PlaymeowValueTable.Engine.*.dll` to `<game folder>\BepInEx\plugins\PlaymeowValueTable\`.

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
