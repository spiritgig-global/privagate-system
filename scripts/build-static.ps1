Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$web = Join-Path $root "apps\web"

Set-Location $root
pnpm.cmd --filter @privagate/web build

$dist = Join-Path $web "out"
$artifacts = Join-Path $root "artifacts"
$archive = Join-Path $artifacts "privagate-static.zip"

New-Item -ItemType Directory -Force -Path $artifacts | Out-Null
if (Test-Path $archive) {
  Remove-Item -LiteralPath $archive -Force
}

Compress-Archive -Path (Join-Path $dist "*") -DestinationPath $archive -CompressionLevel Optimal

Write-Host "Static export: $dist"
Write-Host "Static archive: $archive"
