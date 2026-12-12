[English](README.md) | [繁體中文](README.zh-TW.md) | [日本語](README.ja.md) | **한국어**

# Playmeow Value Table

Playmeow 엔진(Unity IL2CPP)으로 만든 게임용 BepInEx 6 모드와 Windows 데스크톱 앱입니다. 게임이 실행되는 동안 모드가 게임의 수치 테이블을 앱에 공개하고, 앱에서 그 값을 살펴보고 바꿀 수 있습니다.

![앱의 값 테이블 탭](docs/screenshot.png)

앱 화면은 영어, 번체 중국어, 일본어를 지원합니다. 시스템 언어를 따르며(그 밖의 언어에서는 영어), 오른쪽 위에서 바꿀 수 있습니다.

## 기능

- **수치 테이블**: 게임 데이터베이스의 모든 테이블을 게임 자체의 테이블·필드 이름과 함께 실시간으로 볼 수 있습니다.
- **값 설정과 잠금**: 셀을 원하는 값으로 설정하거나, 잠가서 게임이 바꾸지 못하게 할 수 있습니다.
- **필드 단위 변환**: 게임이 필드에 값을 쓰는 방식을 바꿉니다. 해당 필드의 모든 행에 적용됩니다.
  - **배율**: 증가할 때와 감소할 때 각각의 배율(예: 돈이 늘 때마다 ×10). 「현재 값 ± 무언가」 형태의 증감에만 배율이 적용되며, 값을 직접 지정하거나 다시 계산하거나 곱하는 쓰기에는 영향을 주지 않습니다.
  - 또는 **스크립트**: C# 식 하나를 쓰면 그 결과가 대신 기록됩니다. 예: `old + delta * 2`, `Math.Max(next, old)`. `old`, `next`, `delta`, `source`, `row`, 다른 셀의 값, `Math.*`를 쓸 수 있습니다.
  - 변환은 선택해 둔 쓰기 출처(그 필드에 값을 쓰는 게임 공식)에만 적용됩니다.
- **수치 테이블 이름 번역**: 수치 테이블의 이름(테이블·필드·행)은 게임 자체의 언어입니다. JSON 파일로 복사해 직접 또는 AI로 번역한 뒤 붙여 넣으면, 앱이 번역된 이름을 보여 줍니다(원문 표시로 되돌릴 수도 있습니다).
- **쓰기 로그**: 게임의 쓰기를 이전 값 → 새 값, 그리고 어떤 공식이 썼는지와 함께 실시간으로 보여 줍니다.
- **스캔**: Cheat Engine처럼 게임에서 보이는 숫자가 어느 셀에 있는지 찾습니다. 스캔을 시작하고, 게임에서 숫자를 바꾼 다음 범위를 좁혀 갑니다(바뀜, 증가, 감소, 같음 …).
- **MCP 서버**: Claude 같은 AI 어시스턴트를 위한 [MCP](https://modelcontextprotocol.io) 서버입니다. 실행 중인 게임 목록, 값 검색, 필드 상세와 쓰기 출처, 쓰기 로그 조회, 값의 변화로 스캔하기에 더해, 셀 값 설정·잠금·고정, 필드의 배율이나 스크립트 설정, 수치 테이블 이름 번역 내보내기와 가져오기(AI가 수치 테이블의 이름을 번역하게 하기)도 할 수 있습니다.

## 요구 사항

- Windows x64
- [BepInEx 6.0.0-be.793, Unity IL2CPP, win-x64](https://builds.bepinex.dev/projects/bepinex_be/793/BepInEx-Unity.IL2CPP-win-x64-6.0.0-be.793%2Bdbc82f0.zip) ([BepInEx bleeding-edge builds](https://builds.bepinex.dev/projects/bepinex_be)). `with-BepInEx` 패키지에는 이미 들어 있습니다.
- Microsoft Edge WebView2 Runtime (Windows 10/11에 기본 설치됨)
- Node.js 22 이상 (MCP 서버를 쓸 때만)

## 설치

먼저 세이브를 백업하세요([안전](#안전) 참고). 그다음 릴리스에서 패키지 하나를 고릅니다.

- **게임에 BepInEx가 아직 없을 때**: `PlaymeowValueTable-v0.1.0-with-BepInEx.zip`을 게임 폴더(게임 `.exe`가 있는 폴더)에 압축 해제합니다. 수정하지 않은 공식 BepInEx be.793과 모드가 들어 있습니다.
- **BepInEx 6 be.793이 이미 설치되어 있을 때**: `PlaymeowValueTable-v0.1.0-mod.zip`을 게임 폴더에 압축 해제합니다. `BepInEx\plugins\PlaymeowValueTable\`만 추가됩니다.

> [!WARNING]
> 이미 BepInEx가 설치된 게임에 `with-BepInEx` 패키지를 덮어서 풀지 마세요. BepInEx의 핵심 파일과 `doorstop_config.ini`를 덮어씁니다.

BepInEx를 직접 설치하려면 위 링크의 BepInEx를 게임 폴더에 압축 해제하고, 게임을 한 번 실행했다가 종료한 뒤 모드 전용 패키지를 사용하세요.

게임을 실행합니다. BepInEx를 설치한 뒤 첫 실행은 BepInEx가 필요한 파일을 생성하느라 시간이 더 걸립니다. 게임 옆에 BepInEx 콘솔 창이 열리고, 모드가 로드되면 `Value table pipe: …`가 출력됩니다.

## 사용법

1. 게임을 실행합니다.
2. `PlaymeowValueTable-v0.1.0-app-win-x64.exe`를 실행합니다. 설치가 필요 없는 실행 파일입니다.
3. 위쪽 드롭다운에서 게임을 고릅니다. 값을 읽을 수 있게 되면 상태가 「Game data ready」(게임 데이터 준비 완료)로 표시되며, 타이틀 화면에서 이미 이 상태가 됩니다.

앱에는 Values(값 테이블), Scan(스캔), Write log(쓰기 로그)의 세 탭이 있습니다. 셀을 선택하면 오른쪽 패널에서 값 설정, 잠금, 변환을 할 수 있습니다.

변환과 잠금은 게임마다 `<게임 폴더>\BepInEx\config\PlaymeowValueTable.data.json`에, 고정(핀)은 같은 폴더의 `PlaymeowValueTable.pins.json`에, 수치 테이블 이름 번역은 `PlaymeowValueTable.titles.json`에 저장됩니다.

## 제거

`BepInEx\plugins\PlaymeowValueTable\` 폴더를 삭제합니다. 변환, 잠금, 고정, 수치 테이블 이름 번역도 지우려면 `BepInEx\config\PlaymeowValueTable.data.json`, `PlaymeowValueTable.pins.json`, `PlaymeowValueTable.titles.json`도 삭제합니다.

`with-BepInEx` 패키지로 설치한 BepInEx를 제거하려면 게임 폴더에서 `BepInEx\`, `dotnet\`, `licenses\`, `winhttp.dll`, `doorstop_config.ini`, `.doorstop_version`, `changelog.txt`도 삭제합니다.

## 테스트한 게임

| 게임 | Steam app id | Playmeow runtime | Unity | BepInEx |
|---|---|---|---|---|
| Cao Cao's Ambition--A Harem of MILFs | [3436160](https://store.steampowered.com/app/3436160/) | 0.14.19 | 2021.3.45f2c1 | 6.0.0-be.793 |
| Girl in Crimson Dress - Tales of the demons in the mountain | [2564100](https://store.steampowered.com/app/2564100/) | 0.14.19 | 2021.3.45f2c1 | 6.0.0-be.793 |

runtime 0.14.19인 다른 Playmeow 게임도 아마 동작하겠지만 테스트하지 않았습니다. 다른 runtime 버전은 테스트하지 않았습니다. 모드는 엔진 메서드를 후킹하는데, 버전에 따라 메서드 시그니처나 게임 데이터 구조가 다를 수 있습니다.

게임의 runtime 버전은 `<게임 폴더>\<Game>_Data\StreamingAssets\version.txt`의 `BuildVersion` 줄에서 확인할 수 있습니다.

## 안전

- **시작하기 전에 세이브를 백업하세요.**
- 모드는 세이브 파일에 절대 쓰지 않지만, 바꾼 값(변환으로 바뀐 값 포함)은 다른 값과 마찬가지로 게임이 세이브에 저장합니다.
- 모드를 제거하면 모든 효과가 멈추지만, 이미 바뀐 값은 세이브에 남습니다.

## 알려진 제한

- 전용 전체 화면에서 alt-tab으로 앱에 전환하는 방식은 테스트하지 않았습니다. 창 모드, 테두리 없는 창, 보조 모니터에서는 동작합니다.
- 잠금은 해당 셀에 다음 쓰기가 일어날 때부터 적용되며, 로드 직후 바로 적용되지는 않습니다.
- 변환은 필드 전체(모든 행)에 적용됩니다.

## 앱 exe는 서명되지 않았습니다

처음 실행할 때 Windows SmartScreen 경고가 나타날 수 있습니다. 「추가 정보」를 누른 뒤 「실행」을 선택하세요. 내려받은 파일은 릴리스의 `SHA256SUMS.txt`로 확인하세요.

```powershell
Get-FileHash .\PlaymeowValueTable-v0.1.0-app-win-x64.exe -Algorithm SHA256
```

## MCP 서버

`PlaymeowValueTable-v0.1.0-mcp.zip`을 원하는 위치에 압축 해제하고 안에 있는 `server.mjs`를 등록합니다. Claude Code의 경우:

```
claude mcp add -s user playmeow -- node <경로>\server.mjs
```

Claude Desktop 설정 방법은 zip 안의 README에 있습니다. 읽기 도구: `list_games`, `find_values`, `inspect_field`, `field_sources`, `write_log`, `scan`, `export_titles`. 쓰기 도구: `set_transform`, `set_value`, `set_lock`, `pin`, `import_titles`. 모드를 설치한 게임이 실행 중이어야 합니다.

## 소스에서 빌드

**모드** (`PlaymeowValueTable\`): `global.json`에 지정된 .NET SDK (7.0.410 또는 그 이후의 7.0 SDK).

```
cd PlaymeowValueTable
dotnet build -c Release -p:GameInteropDir=<게임 폴더>\BepInEx\interop
```

`interop` 폴더는 BepInEx를 설치한 게임을 처음 실행할 때 BepInEx가 생성합니다. 같은 runtime의 게임이면 어느 것이든 됩니다. 결과물은 `bin\Release\net6.0\PlaymeowValueTable.dll`과 `DynamicExpresso.Core.dll`이며, 둘 다 `<게임 폴더>\BepInEx\plugins\PlaymeowValueTable\`에 복사합니다.

**앱과 MCP 서버** (`PlaymeowValueTableApp\`): Node.js 22.22.3+, 24.15+ 또는 26+ (Angular의 요구 사항), Rust 툴체인(stable, MSVC)과 [Tauri 사전 요구 사항](https://v2.tauri.app/start/prerequisites/).

```
cd PlaymeowValueTableApp
npm ci
npm run build
```

`npm run build`는 `build:ui`(Angular), `build:mcp`(MCP 번들, `mcp\dist\server.mjs`), `build:app`(`cargo build --release`, 결과물 `src-tauri\target\release\playmeow-value-table.exe`)를 차례로 실행합니다. MCP 서버만 빌드하려면 `npm run build:mcp`를 사용합니다.

## 면책 조항

이 프로젝트는 Playmeow 및 어떤 게임 퍼블리셔와도 관련이 없습니다. 사용에 따른 책임은 사용자에게 있습니다.

## 라이선스

[MIT](LICENSE). 서드파티 구성 요소와 라이선스는 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)를 참고하세요.
