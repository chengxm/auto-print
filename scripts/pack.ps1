# 打包 Chrome 扩展为 zip（用于上传 Chrome Web Store）
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$manifest = Get-Content (Join-Path $root "manifest.json") -Raw | ConvertFrom-Json
$version = $manifest.version
$outDir = Join-Path $root "dist"
$zipName = "auto-print-v$version.zip"
$zipPath = Join-Path $outDir $zipName
$staging = Join-Path $outDir "staging"

$include = @(
  "manifest.json",
  "background.js",
  "scroll-capture.js",
  "image-stitch.js",
  "pdf-image.js",
  "popup",
  "options",
  "icons"
)

if (Test-Path $staging) { Remove-Item $staging -Recurse -Force }
New-Item -ItemType Directory -Path $staging -Force | Out-Null

foreach ($item in $include) {
  $src = Join-Path $root $item
  if (-not (Test-Path $src)) {
    Write-Error "Missing required file: $item"
  }
  Copy-Item $src (Join-Path $staging $item) -Recurse -Force
}

if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir -Force | Out-Null }
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }

Compress-Archive -Path (Join-Path $staging "*") -DestinationPath $zipPath -Force
Remove-Item $staging -Recurse -Force

Write-Host "Packaged: $zipPath" -ForegroundColor Green
Write-Host "Version:  $version"
Write-Host "Upload this zip to Chrome Web Store Developer Dashboard."
