# BepInEx third-party notices

The files listed below are distributed **unmodified**, exactly as they appear in the official
BepInEx 6.0.0-be.793 IL2CPP win-x64 build:

- Artifact: <https://builds.bepinex.dev/projects/bepinex_be/793/BepInEx-Unity.IL2CPP-win-x64-6.0.0-be.793%2Bdbc82f0.zip>
- BepInEx source for this build: <https://github.com/BepInEx/BepInEx/tree/dbc82f05b8ea34833de5b6a723eb60dd8398e0b1>

Paths are relative to the game folder. Each license file named in the last column sits next to
this NOTICE.md and holds the upstream license text verbatim.

## Components

| File(s) | Component | Version | License (SPDX) | Source | License file(s) |
|---|---|---|---|---|---|
| `BepInEx/core/BepInEx.Core.dll`, `BepInEx.Preloader.Core.dll`, `BepInEx.Unity.Common.dll`, `BepInEx.Unity.IL2CPP.dll` (+ their `.xml`, `BepInEx.Unity.IL2CPP.dll.config`), `doorstop_config.ini`, `changelog.txt` | BepInEx | 6.0.0-be.793+dbc82f0 | LGPL-2.1-or-later | [BepInEx/BepInEx@dbc82f0](https://github.com/BepInEx/BepInEx/tree/dbc82f05b8ea34833de5b6a723eb60dd8398e0b1) | `BepInEx.LICENSE.txt` |
| `winhttp.dll`, `.doorstop_version` | UnityDoorstop | 4.6.0 | LGPL-2.1 | [NeighTools/UnityDoorstop v4.6.0](https://github.com/NeighTools/UnityDoorstop/tree/v4.6.0) | `UnityDoorstop.LICENSE.txt` |
| `BepInEx/core/Il2CppInterop.Common.dll`, `Il2CppInterop.Generator.dll`, `Il2CppInterop.HarmonySupport.dll`, `Il2CppInterop.Runtime.dll` | Il2CppInterop | 1.5.3 | LGPL-3.0-only | [BepInEx/Il2CppInterop v1.5.3](https://github.com/BepInEx/Il2CppInterop/tree/dbda1cb353b0f4253345dc45136d170b9e50a5a0) | `Il2CppInterop.LICENSE.txt`, `GPL-3.0.txt` |
| `BepInEx/core/dobby.dll` | Dobby (BepInEx build) | 1.0.5 | Apache-2.0 | [BepInEx/Dobby v1.0.5](https://github.com/BepInEx/Dobby/tree/v1.0.5) | `Dobby.LICENSE.txt` |
| `BepInEx/core/0Harmony.dll` | HarmonyX (based on Harmony) | 2.10.2 | MIT | [BepInEx/HarmonyX v2.10.2](https://github.com/BepInEx/HarmonyX/tree/v2.10.2) | `HarmonyX.LICENSE.txt`, `Harmony.LICENSE.txt` |
| `BepInEx/core/MonoMod.RuntimeDetour.dll`, `MonoMod.Utils.dll` | MonoMod | 22.7.31.1 | MIT | [MonoMod/MonoMod v22.07.31.01](https://github.com/MonoMod/MonoMod/tree/v22.07.31.01) | `MonoMod.LICENSE.txt` |
| `BepInEx/core/MonoMod.Backports.dll`, `MonoMod.ILHelpers.dll` | MonoMod.Backports / MonoMod.ILHelpers | 1.1.2 / 1.1.0 | MIT | [MonoMod/MonoMod@a1b8285](https://github.com/MonoMod/MonoMod/tree/a1b82852b2574742776af08818487b90b0bfab93) | `MonoMod.LICENSE.txt` |
| `BepInEx/core/Mono.Cecil.dll`, `Mono.Cecil.Mdb.dll`, `Mono.Cecil.Pdb.dll`, `Mono.Cecil.Rocks.dll` | Mono.Cecil | 0.11.4 | MIT | [jbevain/cecil 0.11.4](https://github.com/jbevain/cecil/tree/0.11.4) | `Mono.Cecil.LICENSE.txt`, `Mono.Cecil.Microsoft.Cci.Pdb.LICENSE.txt` |
| `BepInEx/core/Cpp2IL.Core.dll`, `LibCpp2IL.dll`, `WasmDisassembler.dll`, `StableNameDotNet.dll` | Cpp2IL | 2022.1.0-development.1452 (StableNameDotNet 0.1.0-development.1452) | MIT | [SamboyCoding/Cpp2IL@558ddd9](https://github.com/SamboyCoding/Cpp2IL/tree/558ddd98642010897d54316b51fbaa7889fda093) | `Cpp2IL.LICENSE.txt` |
| `BepInEx/core/Disarm.dll` | Disarm | 2022.1.0-master.99 | MIT | [SamboyCoding/Disarm@8574010](https://github.com/SamboyCoding/Disarm/tree/8574010015c8c56bb7faad7e407c50b0abe9cc72) | `Disarm.LICENSE.txt` |
| `BepInEx/core/Iced.dll` | Iced | 1.21.0 | MIT | [icedland/iced@601c405](https://github.com/icedland/iced/tree/601c40570d6c986c8e1a6a2e483dd2fdf5ade552) | `Iced.LICENSE.txt` |
| `BepInEx/core/AsmResolver.dll`, `AsmResolver.PE.dll`, `AsmResolver.PE.File.dll`, `AsmResolver.DotNet.dll` | AsmResolver | 6.0.0-beta.5 | MIT | [Washi1337/AsmResolver@124e161](https://github.com/Washi1337/AsmResolver/tree/124e161a9bc0ebb83b4d97276ae3da3c9cfe2fc5) | `AsmResolver.LICENSE.txt` |
| `BepInEx/core/AssetRipper.Primitives.dll` | AssetRipper.Primitives (includes code forked from uTinyRipper) | 3.2.0 | MIT | [AssetRipper/AssetRipper.Primitives@d759b3d](https://github.com/AssetRipper/AssetRipper.Primitives/tree/d759b3db98bf2a1cb8c2181faf5d405610aac585) | `AssetRipper.Primitives.LICENSE.txt`, `AssetRipper.Primitives.uTinyRipper.LICENSE.txt` |
| `BepInEx/core/AssetRipper.CIL.dll` | AssetRipper.CIL | 1.2.2 | MIT | [AssetRipper/AssetRipper.CIL@06216e6](https://github.com/AssetRipper/AssetRipper.CIL/tree/06216e69825ccd6536dc17e9ca81c4d539ce9321) | `AssetRipper.CIL.LICENSE.txt` |
| `BepInEx/core/Gee.External.Capstone.dll` | Capstone.NET (NuGet `AssetRipper.Gee.External.Capstone`) — managed binding only; the native Capstone library is not included | 2.3.2 | MIT | [ds5678/Capstone.NET@b90e380](https://github.com/ds5678/Capstone.NET/tree/b90e380c14e857865c94a355954236e678bd557c) | `Capstone.NET.LICENSE.txt` |
| `BepInEx/core/SemanticVersioning.dll` | semver.net | 2.0.2 | MIT | [adamreeve/semver.net 2.0.2](https://github.com/adamreeve/semver.net/tree/2.0.2) | `SemanticVersioning.LICENSE.txt` |
| `dotnet/*` except the rows below | .NET Runtime (`Microsoft.NETCore.App.Runtime.win-x64`) | 6.0.7 | MIT, with third-party notices | [dotnet/runtime v6.0.7](https://github.com/dotnet/runtime/tree/v6.0.7) | `dotnet-runtime.LICENSE.txt`, `dotnet-runtime.THIRD-PARTY-NOTICES.txt` |
| `dotnet/Microsoft.Extensions.DependencyInjection.dll`, `Microsoft.Extensions.DependencyInjection.Abstractions.dll`, `Microsoft.Extensions.Logging.dll`, `Microsoft.Extensions.Logging.Abstractions.dll`, `Microsoft.Extensions.Options.dll`, `Microsoft.Extensions.Primitives.dll`, `Microsoft.Bcl.AsyncInterfaces.dll` | .NET libraries | 6.0.0 | MIT | [dotnet/runtime v6.0.0](https://github.com/dotnet/runtime/tree/v6.0.0) | `dotnet-runtime.LICENSE.txt`, `dotnet-runtime.THIRD-PARTY-NOTICES.txt` |
| `dotnet/msquic.dll` | MsQuic (Schannel build, via `System.Net.MsQuic.Transport` 6.0.0-preview.7.21417.1) | 1.7.0 | MIT | [microsoft/msquic v1.7.0](https://github.com/microsoft/msquic/tree/v1.7.0) | `msquic.LICENSE.txt` |
| `dotnet/Microsoft.DiaSymReader.Native.amd64.dll` | Microsoft.DiaSymReader.Native (NuGet 16.9.0-beta1.21055.5) | 14.28.29715.1 | LicenseRef-Microsoft-.NET-Library (proprietary; redistributed as part of the .NET 6.0.7 runtime pack) | No public source | `Microsoft.DiaSymReader.Native.LICENSE.txt` |

## LGPL components

**BepInEx** (LGPL-2.1-or-later), **UnityDoorstop** (LGPL-2.1) and **Il2CppInterop** (LGPL-3.0-only)
are shipped as unmodified binaries built from the exact sources linked above:

- BepInEx: <https://github.com/BepInEx/BepInEx/tree/dbc82f05b8ea34833de5b6a723eb60dd8398e0b1>
- UnityDoorstop: <https://github.com/NeighTools/UnityDoorstop/tree/v4.6.0>
  (binary: `doorstop_win_release_4.6.0.zip`, `x64/winhttp.dll`, from the v4.6.0 release)
- Il2CppInterop: <https://github.com/BepInEx/Il2CppInterop/tree/dbda1cb353b0f4253345dc45136d170b9e50a5a0>
  (NuGet packages `Il2CppInterop.*` 1.5.3)

Each of them is a separate DLL that is loaded dynamically at run time; nothing is statically
linked into the mod. You may replace any of these DLLs with your own build of the corresponding
library (modified or not) by overwriting the file in the game folder.

The LGPL-2.1 text is included in `BepInEx.LICENSE.txt` and `UnityDoorstop.LICENSE.txt`.
The LGPL-3.0 text, followed by the GPL-3.0 text it incorporates, is in `Il2CppInterop.LICENSE.txt`
as published upstream; `GPL-3.0.txt` holds the GPL-3.0 part of that same file on its own.

## .NET runtime

The `dotnet/` folder is the official Microsoft .NET 6.0.7 runtime (`Microsoft.NETCore.App.Runtime.win-x64`
6.0.7, dotnet/runtime commit 0ec02c8c96e2eda06dc5b5edfdbdba0f36415082), repackaged by BepInEx from
<https://github.com/BepInEx/dotnet-runtime/releases/tag/6.0.7> (`mini-coreclr-Release.zip`).
The runtime is MIT-licensed (`dotnet-runtime.LICENSE.txt`) and includes third-party components whose
notices are reproduced in `dotnet-runtime.THIRD-PARTY-NOTICES.txt` (from dotnet/runtime v6.0.7).

`Microsoft.DiaSymReader.Native.amd64.dll` is part of that runtime pack, but its own NuGet package
(`Microsoft.DiaSymReader.Native`) is licensed under the Microsoft Software License Terms for the
Microsoft .NET Library, reproduced in `Microsoft.DiaSymReader.Native.LICENSE.txt`.
