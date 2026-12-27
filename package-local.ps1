$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $target = 'dist\local-evaluation'
    New-Item -ItemType Directory -Force $target | Out-Null
    Compress-Archive -Path 'dist\extension\*' -DestinationPath "$target\EchoAgent-Chrome.zip" -Force
    Copy-Item 'apps\android\app\build\outputs\apk\debug\app-debug.apk' "$target\EchoAgent-debug.apk"
    Copy-Item 'apps\windows\src-tauri\target\release\bundle\nsis\EchoAgent_0.1.0_x64-setup.exe' $target
    Copy-Item 'apps\windows\src-tauri\target\release\echoagent.exe' "$target\EchoAgent-portable.exe"
    $items = Get-ChildItem "$target\*" -Include '*.apk','*.zip','*.exe'
    if ($items.Count -ne 4) { throw 'Expected four local builds' }
    $items | ForEach-Object {
        "$((Get-FileHash $_.FullName).Hash)  $($_.Name)"
    } | Set-Content -Encoding ascii "$target\SHA256SUMS.txt"
    foreach ($line in Get-Content "$target\SHA256SUMS.txt") {
        $digest, $name = $line -split '  ', 2
        if ((Get-FileHash -LiteralPath (Join-Path $target $name)).Hash -ne $digest) {
            throw "Digest mismatch: $name"
        }
    }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [IO.Compression.ZipFile]::OpenRead((Resolve-Path "$target\EchoAgent-Chrome.zip").Path)
    try {
        $files = Get-ChildItem 'dist\extension' -File
        if ($zip.Entries.Count -ne $files.Count) { throw 'Unexpected Chrome archive contents' }
        foreach ($file in $files) {
            $entry = $zip.GetEntry($file.Name)
            if (!$entry) { throw "Missing Chrome file: $($file.Name)" }
            $stream = $entry.Open()
            try {
                if ((Get-FileHash -InputStream $stream).Hash -ne (Get-FileHash $file.FullName).Hash) {
                    throw "Chrome file mismatch: $($file.Name)"
                }
            } finally { $stream.Dispose() }
        }
        Write-Output "Verified four checksums and $($files.Count) Chrome files."
    } finally { $zip.Dispose() }
    $items | Select-Object Name,Length
} finally {
    Pop-Location
}
