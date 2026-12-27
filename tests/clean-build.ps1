$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$clean = Join-Path $env:TEMP ('opencode\echo-clean-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path "$clean\apps","$clean\models" | Out-Null
foreach($name in 'package.json','package-lock.json','build.mjs','bundle.mjs','tsconfig.json','packages') {
    Copy-Item "$root\$name" $clean -Recurse
}
foreach($name in 'browser-prototype','chrome-extension') {
    Copy-Item "$root\apps\$name" "$clean\apps" -Recurse
}
Copy-Item "$root\models\tokenizer.json" "$clean\models"
Push-Location $clean
try {
    npm.cmd ci --no-fund --no-audit
    if ($LASTEXITCODE) {throw 'Failed clean install'}
    npm.cmd run build
    if ($LASTEXITCODE) {throw 'Failed clean build'}
    foreach($variant in 'web','extension') {
        $built = @(Get-ChildItem "dist\$variant" -File)
        $reference = @(Get-ChildItem "$root\dist\$variant" -File)
        if ($built.Count -ne $reference.Count) {throw 'Unexpected file count'}
        foreach($file in $built) {
            $expected = (Get-FileHash "$root\dist\$variant\$($file.Name)").Hash
            if ($expected -ne (Get-FileHash $file.FullName).Hash) {throw "Mismatch: $($file.Name)"}
        }
        Write-Output "$variant reproduced $($built.Count) identical files"
    }
} finally {
    Pop-Location
    # This directory was created above with a new random name for this run only.
    Remove-Item -LiteralPath $clean -Recurse -Force
}
