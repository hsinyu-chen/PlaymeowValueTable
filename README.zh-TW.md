[English](README.md) | **繁體中文** | [日本語](README.ja.md)

# Playmeow Value Table

給 Playmeow 引擎遊戲（Unity IL2CPP）用的 BepInEx 6 mod，加上一個 Windows 桌面 app。遊戲執行時，mod 把遊戲的數值表開放給 app，你可以在 app 裡瀏覽、修改。

> [!WARNING]
> **請支持開發者**：這個工具是給已經買下遊戲、想換個方式玩的人用的。請不要拿它在退款期限內速通遊戲再申請退款，小型開發團隊靠的就是每一份銷售。
>
> 真的這樣做的人，祝你的存檔永遠讀不出來、CG 收藏全部消失。

> [!WARNING]
> **小心劇透**：數值表的表名、欄位名和 key 直接來自遊戲資料，常常會透露劇情線索，例如隱藏角色、結局條件或後期事件的旗標。還沒玩完的話，瀏覽和搜尋時請務必小心。
>
> 想避開劇透的話，從「掃描」分頁開始，用遊戲裡看到的數字掃描：掃描是第一個分頁，只會顯示符合條件的格子。（不輸入數字就開始掃描的話，所有數值都算符合。）

![app 的值表分頁](docs/screenshot.zh-TW.png)

app 介面有繁體中文、英文和日文，預設跟隨系統語言（任何中文都顯示繁體中文，這三種以外的語言顯示英文）；在右上角選的語言會被記住。

## 功能

- **值表**：即時瀏覽遊戲資料庫的每一張表，顯示遊戲自己的表名與欄位名稱。
- **設值與鎖定**：把某格設成指定的值，或鎖住它，讓遊戲改不動。
- **釘選**：用星號把格子釘選起來，集中顯示在表格清單上方的「釘選」清單。
- **整欄設定與單格設定**：改變遊戲寫入數值的方式。**整欄設定**套用到某個欄位的每一列；**單格設定**只套用到一格（例如某個角色的好感度），在那一格取代整欄設定。兩者都可以是：
  - **倍率**：分別設定增加和減少的倍率（例如金錢每次增加都 ×10）。只有「目前值 ± 某數」這類增減會乘上倍率；直接設定、重算或相乘的寫入不受影響。
  - 或 **腳本**：一行 C# 運算式，寫入的是它算出來的值，例如 `old + delta * 2` 或 `Math.Max(next, old)`。可以用 `old`、`next`、`delta`、`source`、`row`、其他格的值和 `Math.*`。
  - 每個設定只套用到你勾選的寫入來源（會寫這個欄位的遊戲公式）。
  - 每個設定都可以停用：設定保留但不作用（停用的單格設定讓那一格改用整欄設定），之後打開「啟用」開關就恢復。
- **值表名稱翻譯**：值表的名稱（表、欄位和列）是遊戲本身的語言。可以把它們複製成 JSON 檔，自己或用 AI 翻譯後貼回來，app 就會顯示翻譯後的名稱（也可以切回原文）。
- **寫入紀錄**：即時列出遊戲的寫入，包含舊值 → 新值，以及是哪條公式寫的。
- **掃描**：類似 Cheat Engine，找出遊戲裡看到的某個數字存在哪一格：開始掃描、在遊戲裡讓數字變動，再逐步篩選（有變、增加、減少、等於……）。
- **MCP server**：給 Claude 等 AI 助理用的 [MCP](https://modelcontextprotocol.io) server。可以列出執行中的遊戲、搜尋數值、檢視某個欄位、查它的寫入來源、讀寫入紀錄、依數值的變化掃描，也可以設值、鎖定、釘選格子、為整個欄位或單一格子設定倍率或腳本、停用或重新啟用設定，以及匯出、匯入值表名稱翻譯（讓 AI 幫你翻譯值表的名稱）。

## 支援的遊戲

| 遊戲 | Steam app id | 組別 | Playmeow runtime | Unity |
|---|---|---|---|---|
| 曹操的人妻野望 | [3436160](https://store.steampowered.com/app/3436160/) | A | 0.14.19 | 2021.3.45f2c1 |
| 紅衣少女- 山中鬼魅的傳說 | [2564100](https://store.steampowered.com/app/2564100/) | A | 0.14.19 | 2021.3.45f2c1 |
| 墮落精靈·芙蕾雅 | [2651440](https://store.steampowered.com/app/2651440/) | A | 0.14.4 | 2021.3.45f2c1 |
| 魔界少女與奴隸召喚術 | [1997460](https://store.steampowered.com/app/1997460/) | B | 較舊（沒有 `version.txt`） | 2021.3.5f1 |
| 劉嬋養成計劃 | [1997480](https://store.steampowered.com/app/1997480/) | C | 較舊（沒有 `version.txt`） | 2021.3.5f1 |
| 眼眸之城與夢境少女 | [1997420](https://store.steampowered.com/app/1997420/) | C | 較舊（沒有 `version.txt`） | 2021.3.5f1 |
| 邊境征服者 | [1820050](https://store.steampowered.com/app/1820050/) | C | 較舊（沒有 `version.txt`） | 2021.3.5f1 |
| MILF Conditioning | [1924680](https://store.steampowered.com/app/1924680/) | D | 較舊（沒有 `version.txt`） | 2021.3.5f1 |

A 組和 B 組的引擎在 `Assembly-CSharp.dll` 裡，B 組的 runtime 比較舊；C 組和 D 組的引擎在 `Render.dll` 裡，D 組是較舊的形式，mod 用不同的方式讀取。mod 帶三個 adapter：A 組和 B 組共用一個，C 組、D 組各一個，會自動選用遊戲對應的那個。八款都是用 BepInEx 6.0.0-be.793 確認的。

測試到什麼程度：

- 八款都能載入 mod、patch 所有 hook、回報引擎受支援，並在標題畫面讀到數值。
- 遊戲中的設定（金錢 ×10）已實際玩曹操的人妻野望確認有效。
- 較舊 runtime（B 組、C 組和 D 組）上遊戲中的設定還沒有實際玩過確認。

**其他 Playmeow 遊戲**：mod 在 patch 任何東西之前，會先確認它需要的遊戲方法全都在。遇到不支援的引擎時，它什麼都不 patch，遊戲照原樣執行；app 會顯示一則提示說明原因，MCP 工具也會回傳同樣的原因（mod 透過 `state.engine` 回報）。所以其他 Playmeow 遊戲可以直接試試看。

用 Unity Mono backend 建置的 Playmeow 遊戲（遊戲資料夾裡有 `<Game>_Data\Managed\`，沒有 `GameAssembly.dll`）不支援：mod 和它使用的 BepInEx 版本都只適用 IL2CPP。

怎麼看自己的遊戲是哪一種：較新的遊戲有 `<遊戲資料夾>\<Game>_Data\StreamingAssets\version.txt`，`BuildVersion` 那一行就是 runtime 版本。A 組涵蓋 runtime 0.14.4 到 0.14.19，mod 需要的引擎方法都一樣，所以推測有這個檔案的較新遊戲都可以使用，只是沒有逐一測試。較舊的遊戲沒有這個檔案，光憑沒有這個檔案看不出遊戲是否受支援，要看 app 的引擎檢查結果。

## 需求

- Windows x64。
- [BepInEx 6.0.0-be.793，Unity IL2CPP，win-x64](https://builds.bepinex.dev/projects/bepinex_be/793/BepInEx-Unity.IL2CPP-win-x64-6.0.0-be.793%2Bdbc82f0.zip)（來自 [BepInEx bleeding-edge builds](https://builds.bepinex.dev/projects/bepinex_be)）。`with-BepInEx` 套件已經內含。
- Microsoft Edge WebView2 Runtime，Windows 10 / 11 已內建。
- Node.js 22 以上，只有 MCP server 需要。

## 安裝

先備份存檔（見[安全須知](#安全須知)），再從 release 挑一個套件：

- **遊戲還沒裝 BepInEx**：把 `PlaymeowValueTable-v0.3.0-with-BepInEx.zip` 解壓縮到遊戲資料夾（遊戲 `.exe` 所在的資料夾）。裡面是未經修改的官方 BepInEx be.793 加上本 mod。
- **已經裝好 BepInEx 6 be.793**：把 `PlaymeowValueTable-v0.3.0-mod.zip` 解壓縮到遊戲資料夾。它只會新增 `BepInEx\plugins\PlaymeowValueTable\`。

> [!WARNING]
> 不要把 `with-BepInEx` 套件解壓縮到已經裝了 BepInEx 的遊戲上：它會覆蓋 BepInEx 的核心檔案和 `doorstop_config.ini`。

想自己裝 BepInEx 的話：把上面連結的 BepInEx 解壓縮到遊戲資料夾，啟動遊戲一次再關掉，然後用只含 mod 的套件。

啟動遊戲。裝了 BepInEx 後第一次啟動會比較久，因為 BepInEx 要產生它需要的檔案；遊戲旁會開一個 BepInEx 主控台視窗，mod 載入後會印出 `Value table pipe: …`。

## 使用

1. 啟動遊戲。
2. 執行 `PlaymeowValueTable-v0.3.0-app-win-x64.exe`。這是免安裝的執行檔。
3. 從上方的下拉選單選擇遊戲。數值可以讀取時狀態會顯示「遊戲資料已就緒」，在標題畫面就會是這個狀態。旁邊會顯示 mod 的版本。

app 有三個分頁：掃描、值表、寫入紀錄。第一次使用時開在掃描，之後會開在上次用的分頁。點選一格後，在右側面板設值、鎖定、釘選或做單格設定；點選欄位名稱則做整欄設定，表格中那一欄會標上底色。值表分頁的寫入類型篩選一開始不勾「重算」和「無寫入」：這些欄位大多是遊戲自己的旗標，很容易改壞。

表格清單上方有「已設定」和「釘選」兩個清單，各自捲動，標題固定顯示；表格的標題列和列名稱也會固定顯示。整欄設定、單格設定和鎖定會列在「已設定」清單。每一項佔一列：左邊是釘選（單格項目）；標記後面是整欄設定、單格設定的「啟用」開關（開是實心綠點、關是空心圓點；關掉就停用，那一項的標記會變灰）和設定的狀態；右邊是「移除」（✕），刪掉那一項的所有設定（單格項目連同鎖定；釘選不受影響）。滑鼠停在按鈕上會顯示名稱。名稱太長放不下時以省略號結尾，滑鼠停上去或選取那一項後在右側面板可看到全文；把視窗拉寬就有更多空間。遊戲目前資料中沒有的格子或欄位會以淡化的 key 顯示，標上虛線圈（滑鼠停上去顯示「目前資料中沒有」），無法點選，但仍可停用或移除。

要翻譯值表的名稱，點上方的「值表名稱翻譯」。「複製到剪貼簿」會把名稱複製成 JSON 檔：`names` 底下每一項是 `"<原文>": "<翻譯>"`，翻譯空白代表還沒翻譯。預設只包含數值欄位、以及含有數值的表和列中還沒翻譯的名稱；按鈕旁的選項可以放寬範圍。只翻譯右邊，每個原文都保持原樣，再把檔案貼進輸入框，按「匯入」。空白的翻譯不會刪掉已有的翻譯；要刪除某個翻譯，把右邊改成 `null`（不加引號）。「顯示翻譯後的名稱」可以在翻譯和原文之間切換。

## 設定存在哪裡

全部依遊戲分別存在 `<遊戲資料夾>\BepInEx\config\`：

- `PlaymeowValueTable.data.json`：整欄設定、單格設定和鎖定；
- `PlaymeowValueTable.pins.json`：釘選；
- `PlaymeowValueTable.names.json`：值表名稱翻譯。

## 版本與相容性

app、mod 和 MCP server 是分開下載的，請全部使用同一個 release 的檔案。它們搭配不起來時，app 會顯示一則提示取代遊戲的數值，MCP server 的工具則會回傳錯誤；兩者都會說明該更新什麼，並列出讀得到的版本。

## 解除安裝

刪除 `BepInEx\plugins\PlaymeowValueTable\` 資料夾。如果也要清掉整欄設定、單格設定、鎖定、釘選和值表名稱翻譯，刪除 `BepInEx\config\PlaymeowValueTable.data.json`、`PlaymeowValueTable.pins.json` 和 `PlaymeowValueTable.names.json`。

如果 BepInEx 是用 `with-BepInEx` 套件裝的，要移除 BepInEx 就再從遊戲資料夾刪除 `BepInEx\`、`dotnet\`、`licenses\bepinex\`、`winhttp.dll`、`doorstop_config.ini`、`.doorstop_version` 和 `changelog.txt`。

## 安全須知

- **開始之前先備份存檔。**
- mod 從不寫入存檔，但你改過的數值（以及整欄設定、單格設定改出來的值）會和其他數值一樣被遊戲存進存檔。
- 移除 mod 後它的所有效果都會停止，但已經改掉的數值會留在存檔裡。

## 已知限制

- 獨佔全螢幕下 alt-tab 切到 app 沒有測試過；視窗、無邊框視窗或第二個螢幕都可以。
- 鎖定在該格下一次被寫入時才生效，讀檔後不會立刻套用。
- 沒有 `id` 的列是依它在表中的位置辨識：遊戲刪掉某一列時，後面各列上的單格設定、鎖定或釘選會改落在補上那個位置的列。

## app 執行檔沒有簽章

第一次執行時 Windows SmartScreen 可能會跳出警告，點「其他資訊」，再點「仍要執行」。請用 release 裡的 `SHA256SUMS.txt` 核對下載的檔案：

```powershell
Get-FileHash .\PlaymeowValueTable-v0.3.0-app-win-x64.exe -Algorithm SHA256
```

## MCP server

把 `PlaymeowValueTable-v0.3.0-mcp.zip` 解壓縮到任意位置，再註冊其中的 `server.mjs`。Claude Code：

```
claude mcp add -s user playmeow -- node <路徑>\server.mjs
```

zip 裡的 README 也有 Claude Desktop 的設定方式和每個工具的說明。讀取工具：`list_games`、`find_values`、`inspect_field`、`field_sources`、`write_log`、`scan`、`export_names`；寫入工具：`set_transform`、`set_value`、`set_lock`、`pin`、`import_names`。需要有裝了 mod 的遊戲正在執行。要讓 AI 翻譯值表的名稱，直接請它做就好，例如「把這個遊戲的值表翻成英文」。

## 從原始碼建置

**Mod**（`PlaymeowValueTable\`）：`global.json` 指定的 .NET SDK（7.0.410 或更新的 7.0 SDK）。

```
cd PlaymeowValueTable
dotnet build Adapters\AssemblyCSharp\PlaymeowValueTable.Engine.AssemblyCSharp.csproj -c Release -p:GameInteropDir=<A> -p:AssemblyCSharpInteropDir=<A> -p:RenderInteropDir=<R> -p:RenderJsonInteropDir=<J>
dotnet build Adapters\Render\PlaymeowValueTable.Engine.Render.csproj -c Release -p:GameInteropDir=<A> -p:AssemblyCSharpInteropDir=<A> -p:RenderInteropDir=<R> -p:RenderJsonInteropDir=<J>
dotnet build Adapters\RenderJson\PlaymeowValueTable.Engine.RenderJson.csproj -c Release -p:GameInteropDir=<A> -p:AssemblyCSharpInteropDir=<A> -p:RenderInteropDir=<R> -p:RenderJsonInteropDir=<J>
```

`<A>`、`<R>` 和 `<J>` 是三款遊戲的 `BepInEx\interop` 資料夾，每個引擎系統一款：`<A>` 取自 A 組或 B 組的遊戲（例如紅衣少女），`<R>` 取自 C 組的遊戲（例如劉嬋養成計畫），`<J>` 取自 D 組的遊戲（MILF Conditioning）。資料夾不是取自該 adapter 所屬組別的遊戲時，adapter 的 build 會停下來，錯誤訊息會指出是哪個屬性；這個資料夾是遊戲裝了 BepInEx 後第一次啟動時由 BepInEx 產生的。每個 adapter 的 build 都會一併 build core。把 `bin\Release\net6.0\PlaymeowValueTable.dll`、`DynamicExpresso.Core.dll` 和每個 `Adapters\*\bin\Release\net6.0\PlaymeowValueTable.Engine.*.dll` 複製到 `<遊戲資料夾>\BepInEx\plugins\PlaymeowValueTable\`。

**App 和 MCP server**（`PlaymeowValueTableApp\`）：Node.js 22.22.3+、24.15+ 或 26+（Angular 的要求），以及 Rust 工具鏈（stable、MSVC）和 [Tauri 的前置需求](https://v2.tauri.app/start/prerequisites/)。

```
cd PlaymeowValueTableApp
npm ci
npm run build
```

`npm run build` 依序執行 `build:ui`（Angular）、`build:mcp`（MCP bundle，`mcp\dist\server.mjs`）和 `build:app`（`cargo build --release`，產出 `src-tauri\target\release\playmeow-value-table.exe`）。只要建置 MCP server 時用 `npm run build:mcp`。

## 免責聲明

本專案與 Playmeow 及任何遊戲發行商無關。使用風險自負。

## 授權

[MIT](LICENSE)。第三方元件與其授權見 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。
