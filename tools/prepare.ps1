# Run this before publishing. It lists every file the app needs offline and
# stamps a version, so phones know when there is something new.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot

$files = @('index.html', 'app.webmanifest')
foreach ($folder in 'css', 'js', 'img', 'data') {
    $path = Join-Path $root $folder
    if (Test-Path $path) {
        $files += Get-ChildItem $path -Recurse -File | ForEach-Object {
            $_.FullName.Substring($root.Length + 1).Replace('\', '/')
        }
    }
}
$files = $files | Sort-Object

# Every JSON file must be readable, or the app would break on the phone.
foreach ($file in $files | Where-Object { $_ -match '\.(json|webmanifest)$' }) {
    try { Get-Content (Join-Path $root $file) -Raw -Encoding UTF8 | ConvertFrom-Json | Out-Null }
    catch { throw "$file has a typo in it: $($_.Exception.Message)" }
}

# sw.js is part of the version too.
$hashes = (@($files) + 'sw.js') | ForEach-Object { $_ + (Get-FileHash (Join-Path $root $_) -Algorithm SHA256).Hash }
$bytes = [Text.Encoding]::UTF8.GetBytes($hashes -join "`n")
$version = ([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($bytes)) -replace '-', '').Substring(0, 12).ToLower()

$list = (@('./') + $files | ForEach-Object { "  '$_'," }) -join "`n"
$text = "// Written by tools/prepare.ps1. Don't edit by hand.`nself.OFFLINE_VERSION = '$version';`nself.OFFLINE_FILES = [`n$list`n];`n"
[IO.File]::WriteAllText((Join-Path $root 'offline-files.js'), $text)
"Ready: version $version, $($files.Count) files saved for offline use."
