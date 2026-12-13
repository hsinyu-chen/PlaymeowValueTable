[English](README.md) | [繁體中文](README.zh-TW.md) | **日本語**

# Playmeow Value Table

Playmeow エンジン（Unity IL2CPP）製のゲーム向けの BepInEx 6 MOD と、Windows 用デスクトップアプリのセットです。ゲームの実行中、MOD がゲームの数値テーブルをアプリに公開し、アプリでそれを閲覧・変更できます。

![アプリの数値テーブルタブ](docs/screenshot.ja.png)

アプリの画面は日本語・英語・繁体字中国語に対応しています。システムの言語に合わせて表示され（中国語はすべて繁体字中国語、この 3 つ以外の言語では英語）、右上で選んだ言語は記憶されます。

## 機能

- **数値テーブル**：ゲームのデータベースにあるすべてのテーブルを、ゲーム自身のテーブル名・フィールド名つきでリアルタイムに閲覧できます。
- **値の設定とロック**：セルに任意の値を設定したり、ロックしてゲームから変更されないようにしたりできます。
- **ピン留め**：星印でセルをピン留めすると、フィルター行の下、テーブル一覧の上にあるピン留め一覧にまとめて表示されます。
- **フィールドの変換とセルの変換**：ゲームが値を書き込む方法を変えます。**フィールドの変換**はフィールドの全行に、**セルの変換**は 1 つのセルだけ（例：あるキャラクターの好感度）に適用され、そのセルではフィールドの変換の代わりになります。どちらも次のどちらかです。
  - **倍率**：増加時・減少時それぞれの倍率（例：お金が増えるたびに ×10）。倍率がかかるのは「現在値 ± 何か」という増減だけで、値の直接設定・再計算・乗算による書き込みには影響しません。
  - または **スクリプト**：C# の式を 1 つ書くと、その結果が代わりに書き込まれます。例：`old + delta * 2`、`Math.Max(next, old)`。`old`、`next`、`delta`、`source`、`row`、ほかのセルの値、`Math.*` が使えます。
  - 変換は、選択したままにした書き込み元（そのフィールドに書き込むゲームの数式）にだけ適用されます。
  - どの変換も無効にできます。設定は残りますが効果はなくなり（無効にしたセルの変換のセルにはフィールドの変換がかかります）、「有効」スイッチをオンにすると元に戻ります。
- **数値テーブル名の翻訳**：数値テーブルの名前（テーブル・フィールド・行）はゲーム自身の言語です。JSON ファイルとしてコピーし、自分で、または AI で翻訳して貼り付けると、アプリは翻訳後の名前を表示します（原文表示にも切り替えられます）。
- **書き込みログ**：ゲームの書き込みを、旧値 → 新値と書き込んだ数式つきでリアルタイムに一覧表示します。
- **スキャン**：Cheat Engine のように、ゲーム内で見える数値がどのセルにあるかを探します。スキャンを開始し、ゲーム内で数値を変化させてから絞り込みます（変化した、増えた、減った、等しい……）。
- **MCP サーバー**：Claude などの AI アシスタント向けの [MCP](https://modelcontextprotocol.io) サーバー。起動中のゲームの一覧、数値の検索、フィールドの詳細と書き込み元、書き込みログの参照、値の変化によるスキャンに加えて、セルの値の設定・ロック・ピン留め、フィールド全体や 1 つのセルへの倍率・スクリプトの設定、数値テーブル名の翻訳のエクスポートとインポート（AI に数値テーブルの名前を翻訳させる）ができます。

## 動作環境

- Windows x64
- [BepInEx 6.0.0-be.793、Unity IL2CPP、win-x64](https://builds.bepinex.dev/projects/bepinex_be/793/BepInEx-Unity.IL2CPP-win-x64-6.0.0-be.793%2Bdbc82f0.zip)（[BepInEx bleeding-edge builds](https://builds.bepinex.dev/projects/bepinex_be) より）。`with-BepInEx` パッケージには同梱済みです。
- Microsoft Edge WebView2 Runtime（Windows 10 / 11 にはプリインストール済み）
- Node.js 22 以降（MCP サーバーを使う場合のみ）

## インストール

まずセーブデータをバックアップしてください（[安全について](#安全について)を参照）。そのうえでリリースからパッケージを 1 つ選びます。

- **ゲームに BepInEx がまだ入っていない場合**：`PlaymeowValueTable-v0.1.0-with-BepInEx.zip` をゲームフォルダ（ゲームの `.exe` があるフォルダ）に展開します。無改変の公式 BepInEx be.793 と MOD が入っています。
- **BepInEx 6 be.793 がすでに入っている場合**：`PlaymeowValueTable-v0.1.0-mod.zip` をゲームフォルダに展開します。追加されるのは `BepInEx\plugins\PlaymeowValueTable\` だけです。

> [!WARNING]
> 既存の BepInEx の上に `with-BepInEx` パッケージを展開しないでください。BepInEx のコアファイルと `doorstop_config.ini` が上書きされます。

BepInEx を自分で入れる場合は、上のリンクの BepInEx をゲームフォルダに展開し、ゲームを一度起動して終了してから、MOD のみのパッケージを使ってください。

ゲームを起動します。BepInEx を入れて最初の起動は、BepInEx が必要なファイルを生成するため時間がかかります。ゲームの横に BepInEx のコンソールウィンドウが開き、MOD が読み込まれると `Value table pipe: …` と表示されます。

## 使い方

1. ゲームを起動します。
2. `PlaymeowValueTable-v0.1.0-app-win-x64.exe` を実行します。インストール不要の実行ファイルです。
3. 上部のドロップダウンからゲームを選びます。数値が読み取れるようになると、状態表示が「ゲームデータ準備完了」になります。タイトル画面の時点でこの状態になります。その横に MOD のバージョンが表示されます。

アプリには「数値テーブル」「スキャン」「書き込みログ」の 3 つのタブがあります。セルを選ぶと、右側のパネルで値の設定、ロック、ピン留め、セルの変換ができます。フィールド名を選ぶと、フィールドの変換ができます。

フィールドの変換、セルの変換、ロックは、フィルター行の下の「設定済み」一覧に表示されます。各項目は 1 行で、左にピン留め（セルの項目）、タグの後ろに変換の項目なら「有効」スイッチ（オンは塗りつぶした緑の点、オフは中空の点。オフにすると変換が無効になり、タグが灰色になります）と変換の状態、右に「削除」（✕）があり、その項目の設定をすべて消します（セルの項目は変換とロック。ピン留めはそのまま）。ボタンにマウスを重ねると名前が出ます。列に収まらない長い名前は省略記号で終わり、マウスを重ねるか項目を選ぶとサイドパネルで全文が見えます。ウィンドウを広げると表示幅が増えます。ゲームの現在のデータにないセルやフィールドはキーが薄く表示され、破線の輪が付きます（マウスを重ねると「現在のデータにありません」と表示）。選択はできませんが、無効化や削除はできます。

数値テーブルの名前を翻訳するには、上部の「数値テーブル名の翻訳」を開きます。「クリップボードにコピー」で名前が JSON ファイルとしてコピーされます。`names` の各項目は `"<原文>": "<翻訳>"` で、翻訳が空なら未翻訳です。初期設定では、数値フィールドと、数値を持つテーブル・行の名前のうち未翻訳のものだけが入ります。ボタンの横のオプションで範囲を広げられます。右側だけを翻訳し、原文はどれもそのままにして、ファイルを入力欄に貼り付けて「インポート」を押します。空の翻訳で既存の翻訳が消えることはありません。翻訳を削除するには右側を `null`（引用符なし）にします。「翻訳後の名前を表示」で翻訳と原文を切り替えられます。

## 設定の保存場所

すべてゲームのインストールごとに `<ゲームフォルダ>\BepInEx\config\` に保存されます。

- `PlaymeowValueTable.data.json`：変換とロック
- `PlaymeowValueTable.pins.json`：ピン留め
- `PlaymeowValueTable.names.json`：数値テーブル名の翻訳

## バージョンと互換性

アプリ、MOD、MCP サーバーは別々にダウンロードします。すべて同じリリースのファイルを使ってください。組み合わせが合わない場合、アプリはゲームの数値の代わりにメッセージを表示し、MCP サーバーのツールはエラーを返します。どちらも、何を更新すればよいかと、読み取れたバージョンを示します。

## アンインストール

`BepInEx\plugins\PlaymeowValueTable\` フォルダを削除します。変換、ロック、ピン留め、数値テーブル名の翻訳も消す場合は `BepInEx\config\PlaymeowValueTable.data.json`、`PlaymeowValueTable.pins.json`、`PlaymeowValueTable.names.json` も削除します。

`with-BepInEx` パッケージで入れた BepInEx を削除するには、さらにゲームフォルダから `BepInEx\`、`dotnet\`、`licenses\bepinex\`、`winhttp.dll`、`doorstop_config.ini`、`.doorstop_version`、`changelog.txt` を削除します。

## 動作確認済みのゲーム

| ゲーム | Steam app id | Playmeow runtime | Unity | BepInEx |
|---|---|---|---|---|
| Cao Cao's Ambition--A Harem of MILFs | [3436160](https://store.steampowered.com/app/3436160/) | 0.14.19 | 2021.3.45f2c1 | 6.0.0-be.793 |
| 紅衣少女 ― 山中に潜む怪異の伝説 ― | [2564100](https://store.steampowered.com/app/2564100/) | 0.14.19 | 2021.3.45f2c1 | 6.0.0-be.793 |

対応しているのは Playmeow runtime 0.14.19 だけです。同じ runtime のほかの Playmeow ゲームでもおそらく動きますが、未確認です。ほかの runtime バージョンは未確認です。MOD はエンジンのメソッドをフックしており、バージョンによってメソッドのシグネチャやゲームデータの構造が異なる可能性があります。

ゲームの runtime バージョンは `<ゲームフォルダ>\<Game>_Data\StreamingAssets\version.txt` の `BuildVersion` 行で確認できます。

## 安全について

- **始める前にセーブデータをバックアップしてください。**
- MOD がセーブファイルに書き込むことはありませんが、変更した値（変換によって変わった値も含む）は、ほかの値と同じようにゲームがセーブします。
- MOD を削除するとすべての効果は止まりますが、すでに変わった値はセーブデータに残ります。

## 既知の制限

- 排他的フルスクリーンで alt-tab してアプリに切り替える使い方は未確認です。ウィンドウ、ボーダーレス、セカンドモニターなら動作します。
- ロックは、そのセルへの次の書き込みから効きます。ロード直後にすぐ反映されるわけではありません。

## アプリの exe は未署名です

初回起動時に Windows SmartScreen の警告が出ることがあります。「詳細情報」を押し、「実行」を選んでください。ダウンロードしたファイルはリリースの `SHA256SUMS.txt` で確認してください。

```powershell
Get-FileHash .\PlaymeowValueTable-v0.1.0-app-win-x64.exe -Algorithm SHA256
```

## MCP サーバー

`PlaymeowValueTable-v0.1.0-mcp.zip` を任意の場所に展開し、中の `server.mjs` を登録します。Claude Code の場合：

```
claude mcp add -s user playmeow -- node <パス>\server.mjs
```

Claude Desktop での設定方法と各ツールの説明は zip 内の README にあります。読み取りツール：`list_games`、`find_values`、`inspect_field`、`field_sources`、`write_log`、`scan`、`export_names`。書き込みツール：`set_transform`、`set_value`、`set_lock`、`pin`、`import_names`。MOD を入れたゲームが起動している必要があります。AI に数値テーブルの名前を翻訳させるには、たとえば「このゲームの数値テーブルを英語に翻訳して」と頼みます。

## ソースからのビルド

**MOD**（`PlaymeowValueTable\`）：`global.json` で指定した .NET SDK（7.0.410 またはそれ以降の 7.0 SDK）。

```
cd PlaymeowValueTable
dotnet build Adapters\AssemblyCSharp\PlaymeowValueTable.Engine.AssemblyCSharp.csproj -c Release -p:GameInteropDir=<A> -p:AssemblyCSharpInteropDir=<A> -p:RenderInteropDir=<R>
dotnet build Adapters\Render\PlaymeowValueTable.Engine.Render.csproj -c Release -p:GameInteropDir=<A> -p:AssemblyCSharpInteropDir=<A> -p:RenderInteropDir=<R>
```

`<A>` と `<R>` は、エンジンの系統ごとに 1 本ずつ選んだゲームの `BepInEx\interop` フォルダです。`<A>` はエンジンが `Assembly-CSharp.dll` にあるゲーム（例：紅衣少女）、`<R>` は `Render.dll` にあるゲーム（例：劉嬋養成計畫）から取ります。このフォルダは、BepInEx を入れたゲームの初回起動時に BepInEx が生成します。各 adapter の build で core も build されます。`bin\Release\net6.0\PlaymeowValueTable.dll`、`DynamicExpresso.Core.dll`、`Adapters\AssemblyCSharp\bin\Release\net6.0\PlaymeowValueTable.Engine.AssemblyCSharp.dll`、`Adapters\Render\bin\Release\net6.0\PlaymeowValueTable.Engine.Render.dll` を `<ゲームフォルダ>\BepInEx\plugins\PlaymeowValueTable\` にコピーします。

**アプリと MCP サーバー**（`PlaymeowValueTableApp\`）：Node.js 22.22.3+、24.15+ または 26+（Angular の要件）、Rust ツールチェーン（stable、MSVC）と [Tauri の前提条件](https://v2.tauri.app/start/prerequisites/)。

```
cd PlaymeowValueTableApp
npm ci
npm run build
```

`npm run build` は `build:ui`（Angular）、`build:mcp`（MCP バンドル、`mcp\dist\server.mjs`）、`build:app`（`cargo build --release`、出力は `src-tauri\target\release\playmeow-value-table.exe`）を順に実行します。MCP サーバーだけをビルドするには `npm run build:mcp` を使います。

## 免責事項

このプロジェクトは Playmeow およびいかなるゲームパブリッシャーとも関係ありません。自己責任でご利用ください。

## ライセンス

[MIT](LICENSE)。サードパーティ製コンポーネントとそのライセンスは [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) を参照してください。
