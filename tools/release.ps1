#Requires -Version 7.2

<#
.SYNOPSIS
Builds the release files into release\v<version>\ and verifies them.

.DESCRIPTION
In order: npm run i18n:check; build the mod, the app and the MCP bundle; stage the release files; write SHA256SUMS.txt;
verify the embedded versions, the with-BepInEx package against the official BepInEx zip, and SHA256SUMS.txt. A failed
build or staging step stops the script; the checks all run, and the script fails at the end if any of them failed. The release version is `version` in PlaymeowValueTableApp\package.json; the release notes are
docs\releases\v<version>.md. Build output goes to release\logs\. The checks against real games are manual: see
PlaymeowValueTableApp\README.md, "Release".

.PARAMETER <id>InteropDir
One per engine family in PlaymeowValueTable\Adapters\families.json, named after its id (e.g. -RenderInteropDir):
<game folder>\BepInEx\interop of a game in that family, whose db assembly must hold the family's marker type. The
AssemblyCSharp family's also builds core.

.PARAMETER BepInExZip
The official BepInEx build the with-BepInEx package carries, as downloaded (see $BepInExZipName). Default: that file in
the folder $env:BEPINEX_STASH, the local stash of BepInEx downloads.
#>
[CmdletBinding()]
param([string]$BepInExZip)
# One mandatory -<id>InteropDir per engine family, from the registry the mod embeds.
dynamicparam {
  $params = [Management.Automation.RuntimeDefinedParameterDictionary]::new()
  foreach ($f in Get-Content -Raw (Join-Path $PSScriptRoot '..\PlaymeowValueTable\Adapters\families.json') | ConvertFrom-Json) {
    $name = "$($f.id)InteropDir"
    $attrs = [Collections.ObjectModel.Collection[Attribute]]::new()
    $attrs.Add([Management.Automation.ParameterAttribute]@{ Mandatory = $true })
    $params[$name] = [Management.Automation.RuntimeDefinedParameter]::new($name, [string], $attrs)
  }
  $params
}

end {
  $ErrorActionPreference = 'Stop'
  Set-StrictMode -Version Latest
  Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem

  # The BepInEx build the READMEs and the release notes name.
  $BepInExZipName = 'BepInEx-Unity.IL2CPP-win-x64-6.0.0-be.793+dbc82f0.zip'
  if (-not $BepInExZip -and $env:BEPINEX_STASH) { $BepInExZip = Join-Path $env:BEPINEX_STASH $BepInExZipName }

  $repo = Split-Path $PSScriptRoot -Parent
  $app = Join-Path $repo 'PlaymeowValueTableApp'
  $modProject = Join-Path $repo 'PlaymeowValueTable'
  $version = (Get-Content -Raw (Join-Path $app 'package.json') | ConvertFrom-Json).version
  if ($version -notmatch '^\d+\.\d+\.\d+') { throw "No release version in PlaymeowValueTableApp\package.json." }
  $v = "v$version"
  $out = Join-Path $repo "release\$v"
  $logs = Join-Path $repo 'release\logs'
  $notes = Join-Path $repo "docs\releases\$v.md"

  # Whether a dll defines a type, read from its metadata without loading it.
  function Test-TypeDefined([string]$dll, [string]$fullName) {
    $fs = [IO.File]::OpenRead($dll)
    $pe = [Reflection.PortableExecutable.PEReader]::new($fs)
    try {
      $md = [Reflection.Metadata.PEReaderExtensions]::GetMetadataReader($pe)
      foreach ($th in $md.TypeDefinitions) {
        $t = $md.GetTypeDefinition($th)
        if ("$($md.GetString($t.Namespace)).$($md.GetString($t.Name))" -eq $fullName) { return $true }
      }
      $false
    } finally { $pe.Dispose(); $fs.Dispose() }
  }

  # Each engine family's adapter builds against that family's interop; core builds against the AssemblyCSharp family's.
  $families = [ordered]@{}
  foreach ($f in Get-Content -Raw (Join-Path $modProject 'Adapters\families.json') | ConvertFrom-Json) {
    $property = "$($f.id)InteropDir"
    $families[$f.id] = @{ Dir = $PSBoundParameters[$property]; Property = $property; Assembly = $f.dbAssembly; Marker = $f.marker }
  }
  foreach ($f in $families.Values) {
    $dll = Join-Path $f.Dir "$($f.Assembly).dll"
    if (-not (Test-Path -LiteralPath $dll -PathType Leaf) -or -not (Test-TypeDefined $dll $f.Marker)) { throw "$($f.Property) '$($f.Dir)' holds no $($f.Assembly).dll with the type $($f.Marker); pass the BepInEx\interop folder of a game in that engine family (BepInEx generates it on the game's first run)." }
  }
  if (-not $BepInExZip) { throw "Pass -BepInExZip <path to $BepInExZipName>, or set BEPINEX_STASH to the folder that holds it." }
  if (-not (Test-Path -LiteralPath $BepInExZip -PathType Leaf)) { throw "BepInEx zip '$BepInExZip' does not exist." }
  if ((Split-Path $BepInExZip -Leaf) -ne $BepInExZipName) { throw "The BepInEx zip must be the official $BepInExZipName, not '$(Split-Path $BepInExZip -Leaf)'." }
  if (-not (Test-Path -LiteralPath $notes)) { throw "No release notes: docs\releases\$v.md is missing." }

  Push-Location $repo
  try { $head = git rev-parse --short HEAD; $dirty = git status --porcelain } finally { Pop-Location }
  "Release $v from $head"
  if ($dirty) { Write-Warning "The working tree has uncommitted changes; the files are built from them, not from $head alone." }

  New-Item -ItemType Directory -Force $logs | Out-Null
  function Invoke-Logged([string]$name, [string]$dir, [scriptblock]$command) {
    $log = Join-Path $logs "$name.log"
    "  $name"
    Push-Location $dir
    try { & $command *> $log } finally { Pop-Location }
    if ($LASTEXITCODE -ne 0) { throw "$name failed (exit $LASTEXITCODE); see $log" }
  }

  # 1. Translations, then the builds.
  'Build'
  Invoke-Logged 'i18n-check' $app { npm.cmd run i18n:check }
  # Every build gets the same properties, so core is built once and every adapter references that build.
  $interopProps = @("-p:GameInteropDir=$($families['AssemblyCSharp'].Dir)") + @($families.Values | ForEach-Object { "-p:$($_.Property)=$($_.Dir)" })
  foreach ($k in $families.Keys) {
    Invoke-Logged "mod-$k" $modProject { dotnet build "Adapters\$k\PlaymeowValueTable.Engine.$k.csproj" -c Release @interopProps }
  }
  Invoke-Logged 'app-and-mcp' $app { npm.cmd run build }

  $modBin = Join-Path $modProject 'bin\Release\net6.0'
  $pluginDir = 'BepInEx/plugins/PlaymeowValueTable/'
  $modFiles = [ordered]@{
    'PlaymeowValueTable.dll'   = Join-Path $modBin 'PlaymeowValueTable.dll'
    'DynamicExpresso.Core.dll' = Join-Path $modBin 'DynamicExpresso.Core.dll'
  }
  foreach ($k in $families.Keys) { $modFiles["PlaymeowValueTable.Engine.$k.dll"] = Join-Path $modProject "Adapters\$k\bin\Release\net6.0\PlaymeowValueTable.Engine.$k.dll" }
  $modFiles['LICENSE'] = Join-Path $repo 'LICENSE'
  $modFiles['THIRD-PARTY-NOTICES.md'] = Join-Path $repo 'THIRD-PARTY-NOTICES.md'

  $licenseFiles = [ordered]@{}
  foreach ($f in Get-ChildItem (Join-Path $repo 'licenses\bepinex') -File | Sort-Object Name) { $licenseFiles['licenses/bepinex/' + $f.Name] = $f.FullName }
  $mcpFiles = [ordered]@{
    'server.mjs'             = Join-Path $app 'mcp\dist\server.mjs'
    'README.md'              = Join-Path $app 'mcp\README.md'
    'LICENSE'                = Join-Path $repo 'LICENSE'
    'THIRD-PARTY-NOTICES.md' = Join-Path $repo 'THIRD-PARTY-NOTICES.md'
  }
  $modZip = Join-Path $out "PlaymeowValueTable-$v-mod.zip"
  $bundleZip = Join-Path $out "PlaymeowValueTable-$v-with-BepInEx.zip"
  $exe = Join-Path $out "PlaymeowValueTable-$v-app-win-x64.exe"
  $mcpZip = Join-Path $out "PlaymeowValueTable-$v-mcp.zip"
  $sums = Join-Path $out 'SHA256SUMS.txt'

  # 2. Stage.
  function Add-File($zip, [string]$name, [string]$path) {
    $e = $zip.CreateEntry($name, [IO.Compression.CompressionLevel]::Optimal)
    $e.LastWriteTime = (Get-Item -LiteralPath $path).LastWriteTime
    $s = $e.Open(); $f = [IO.File]::OpenRead($path)
    try { $f.CopyTo($s) } finally { $f.Dispose(); $s.Dispose() }
  }
  function New-Zip([string]$path, [System.Collections.IDictionary]$files) {
    $z = [IO.Compression.ZipFile]::Open($path, [IO.Compression.ZipArchiveMode]::Create)
    try { foreach ($k in $files.Keys) { Add-File $z $k $files[$k] } } finally { $z.Dispose() }
  }

  'Stage'
  if (Test-Path -LiteralPath $out) { Remove-Item -LiteralPath $out -Recurse -Force }
  New-Item -ItemType Directory $out | Out-Null
  $modEntries = [ordered]@{}
  foreach ($k in $modFiles.Keys) { $modEntries[$pluginDir + $k] = $modFiles[$k] }
  New-Zip $modZip $modEntries

  # The official archive's entries are copied unchanged, then the mod and the BepInEx licenses are added.
  $z = [IO.Compression.ZipFile]::Open($bundleZip, [IO.Compression.ZipArchiveMode]::Create)
  $src = [IO.Compression.ZipFile]::OpenRead($BepInExZip)
  try {
    foreach ($e in $src.Entries) {
      $n = $z.CreateEntry($e.FullName, [IO.Compression.CompressionLevel]::Optimal)
      $n.LastWriteTime = $e.LastWriteTime
      if ($e.FullName.EndsWith('/')) { continue }
      $i = $e.Open(); $o = $n.Open()
      try { $i.CopyTo($o) } finally { $i.Dispose(); $o.Dispose() }
    }
    foreach ($k in $modEntries.Keys) { Add-File $z $k $modEntries[$k] }
    foreach ($k in $licenseFiles.Keys) { Add-File $z $k $licenseFiles[$k] }
  } finally { $src.Dispose(); $z.Dispose() }

  Copy-Item (Join-Path $app 'src-tauri\target\release\playmeow-value-table.exe') $exe
  New-Zip $mcpZip $mcpFiles
  Copy-Item (Join-Path $repo 'THIRD-PARTY-NOTICES.md') (Join-Path $out 'THIRD-PARTY-NOTICES.md')

  # 3. Checksums: LF line endings and two spaces, as sha256sum writes them.
  $lines = Get-ChildItem $out -File | Sort-Object Name |
    ForEach-Object { '{0}  {1}' -f (Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower(), $_.Name }
  [IO.File]::WriteAllText($sums, ($lines -join "`n") + "`n", [Text.UTF8Encoding]::new($false))

  # 4. Verify.
  'Verify'
  $failures = [Collections.Generic.List[string]]::new()
  function Test-That([string]$name, [bool]$ok, [string]$detail = '') {
    "  {0} {1}{2}" -f ($(if ($ok) { 'OK  ' } else { 'FAIL' }), $name, $(if ($detail) { ": $detail" } else { '' }))
    if (-not $ok) { $failures.Add($name) }
  }
  function Get-StreamHash($stream) { try { [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($stream)) } finally { $stream.Dispose() } }
  function Get-FileSha([string]$path) { Get-StreamHash ([IO.File]::OpenRead($path)) }
  function Get-ZipHashes([string]$path) {
    $h = @{}
    $zip = [IO.Compression.ZipFile]::OpenRead($path)
    try { foreach ($e in $zip.Entries) { if (-not $e.FullName.EndsWith('/')) { $h[$e.FullName] = Get-StreamHash $e.Open() } } } finally { $zip.Dispose() }
    $h
  }
  function Read-ZipEntry([string]$zipPath, [string]$name, [string]$to) {
    $zip = [IO.Compression.ZipFile]::OpenRead($zipPath)
    try { [IO.Compression.ZipFileExtensions]::ExtractToFile($zip.GetEntry($name), $to, $true) } finally { $zip.Dispose() }
  }
  # The simple names of the assemblies a dll references, read from its metadata without loading it.
  function Get-AssemblyReferences([string]$dll) {
    $fs = [IO.File]::OpenRead($dll)
    $pe = [Reflection.PortableExecutable.PEReader]::new($fs)
    try {
      $md = [Reflection.Metadata.PEReaderExtensions]::GetMetadataReader($pe)
      @($md.AssemblyReferences | ForEach-Object { $md.GetString($md.GetAssemblyReference($_).Name) })
    } finally { $pe.Dispose(); $fs.Dispose() }
  }
  # MyPluginInfo.PLUGIN_VERSION, read from the dll's metadata without loading it.
  function Get-PluginVersion([string]$dll) {
    $fs = [IO.File]::OpenRead($dll)
    $pe = [Reflection.PortableExecutable.PEReader]::new($fs)
    try {
      $md = [Reflection.Metadata.PEReaderExtensions]::GetMetadataReader($pe)
      foreach ($th in $md.TypeDefinitions) {
        $t = $md.GetTypeDefinition($th)
        if ($md.GetString($t.Name) -ne 'MyPluginInfo') { continue }
        foreach ($fh in $t.GetFields()) {
          $f = $md.GetFieldDefinition($fh)
          if ($md.GetString($f.Name) -eq 'PLUGIN_VERSION') { return [Text.Encoding]::Unicode.GetString($md.GetBlobBytes($md.GetConstant($f.GetDefaultValue()).Value)) }
        }
      }
      $null
    } finally { $pe.Dispose(); $fs.Dispose() }
  }
  # The MCP server's version from its answer to an MCP initialize request over stdio.
  function Get-McpVersion([string]$server) {
    $psi = [Diagnostics.ProcessStartInfo]::new('node')
    $psi.ArgumentList.Add($server)
    $psi.RedirectStandardInput = $true; $psi.RedirectStandardOutput = $true; $psi.UseShellExecute = $false
    $psi.StandardOutputEncoding = [Text.UTF8Encoding]::new($false)
    $p = [Diagnostics.Process]::Start($psi)
    try {
      $p.StandardInput.WriteLine('{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"release-check","version":"0"}}}')
      $p.StandardInput.Flush()
      $line = $p.StandardOutput.ReadLineAsync()
      if (-not $line.Wait(15000)) { return $null }
      ($line.Result | ConvertFrom-Json).result.serverInfo.version
    } finally {
      $p.StandardInput.Close()
      if (-not $p.WaitForExit(5000)) { $p.Kill() }
      $p.Dispose()
    }
  }

  $check = Join-Path $logs 'verify'
  if (Test-Path -LiteralPath $check) { Remove-Item -LiteralPath $check -Recurse -Force }
  New-Item -ItemType Directory $check | Out-Null

  # Versions, read from the staged files.
  $dll = Join-Path $check 'PlaymeowValueTable.dll'
  Read-ZipEntry $modZip ($pluginDir + 'PlaymeowValueTable.dll') $dll
  $pluginVersion = Get-PluginVersion $dll
  Test-That 'mod PLUGIN_VERSION' ($pluginVersion -eq $version) $pluginVersion
  $fileVersion = (Get-Item $dll).VersionInfo.FileVersion
  Test-That 'mod FileVersion' ($fileVersion -eq "$version.0") $fileVersion
  # Core binds to no engine family; each adapter binds to core and to its own family's assembly only.
  $familyAssemblies = @($families.Values | ForEach-Object { $_.Assembly })
  $coreRefs = Get-AssemblyReferences $dll
  Test-That 'core references no engine family assembly' (-not ($coreRefs | Where-Object { $_ -in $familyAssemblies })) ($coreRefs -join ', ')
  foreach ($k in $families.Keys) {
    $adapter = Join-Path $check "PlaymeowValueTable.Engine.$k.dll"
    Read-ZipEntry $modZip ($pluginDir + "PlaymeowValueTable.Engine.$k.dll") $adapter
    $refs = Get-AssemblyReferences $adapter
    $own = $families[$k].Assembly
    Test-That "adapter $k references core and $own only" ('PlaymeowValueTable' -in $refs -and $own -in $refs -and -not ($refs | Where-Object { $_ -in $familyAssemblies -and $_ -ne $own })) ($refs -join ', ')
  }
  $exeInfo = (Get-Item $exe).VersionInfo
  Test-That 'app version resource' ($exeInfo.FileVersion -eq $version -and $exeInfo.ProductVersion -eq $version) "$($exeInfo.FileVersion) / $($exeInfo.ProductVersion)"
  $server = Join-Path $check 'server.mjs'
  Read-ZipEntry $mcpZip 'server.mjs' $server
  $mcpVersion = Get-McpVersion $server
  Test-That 'MCP server version' ($mcpVersion -eq $version) $mcpVersion

  # Package contents: each staged file is its source unchanged; with-BepInEx is the official zip plus exactly the mod and the licenses.
  function Test-Zip([string]$label, [string]$path, [System.Collections.IDictionary]$expected) {
    $got = Get-ZipHashes $path
    $bad = @($expected.Keys | Where-Object { $got[$_] -ne (Get-FileSha $expected[$_]) })
    $extra = @($got.Keys | Where-Object { -not $expected.Contains($_) })
    Test-That "$label holds exactly its $($expected.Count) source files" ($bad.Count -eq 0 -and $extra.Count -eq 0) (($bad + $extra) -join ', ')
  }
  Test-Zip 'mod zip' $modZip $modEntries
  Test-Zip 'mcp zip' $mcpZip $mcpFiles
  $official = Get-ZipHashes $BepInExZip
  $bundle = Get-ZipHashes $bundleZip
  $changed = @($official.Keys | Where-Object { $bundle[$_] -ne $official[$_] })
  Test-That "with-BepInEx: all $($official.Count) official files unchanged" ($changed.Count -eq 0) ($changed -join ', ')
  $added = [ordered]@{}
  foreach ($k in $modEntries.Keys) { $added[$k] = $modEntries[$k] }
  foreach ($k in $licenseFiles.Keys) { $added[$k] = $licenseFiles[$k] }
  $wrong = @($added.Keys | Where-Object { $official.ContainsKey($_) -or $bundle[$_] -ne (Get-FileSha $added[$_]) })
  $unknown = @($bundle.Keys | Where-Object { -not $official.ContainsKey($_) -and -not $added.Contains($_) })
  Test-That "with-BepInEx: plus exactly $($modEntries.Count) mod files and $($licenseFiles.Count) license files" ($wrong.Count -eq 0 -and $unknown.Count -eq 0) (($wrong + $unknown) -join ', ')
  Test-That 'app exe is the build output' ((Get-FileSha $exe) -eq (Get-FileSha (Join-Path $app 'src-tauri\target\release\playmeow-value-table.exe')))
  Test-That 'THIRD-PARTY-NOTICES.md is the repo file' ((Get-FileSha (Join-Path $out 'THIRD-PARTY-NOTICES.md')) -eq (Get-FileSha (Join-Path $repo 'THIRD-PARTY-NOTICES.md')))

  # SHA256SUMS.txt names every other staged file, with its hash.
  $listed = @{}
  foreach ($line in Get-Content $sums) { $hash, $name = $line -split '  ', 2; $listed[$name] = $hash }
  $staged = @(Get-ChildItem $out -File | Where-Object Name -ne 'SHA256SUMS.txt' | ForEach-Object Name)
  $mismatch = @($staged | Where-Object { $listed[$_] -ne (Get-FileHash (Join-Path $out $_) -Algorithm SHA256).Hash.ToLower() })
  Test-That "SHA256SUMS.txt matches all $($staged.Count) files" ($mismatch.Count -eq 0 -and $listed.Count -eq $staged.Count) ($mismatch -join ', ')

  ''
  Get-ChildItem $out -File | Sort-Object Name | ForEach-Object { '{0,12:N0}  {1}  {2}' -f $_.Length, (Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLower(), $_.Name }
  "Release notes: docs\releases\$v.md"
  if ($failures.Count) { throw "$($failures.Count) check(s) failed: $($failures -join '; ')" }
  'All checks passed. Now run the manual checks against real games (PlaymeowValueTableApp\README.md, "Release").'
}
