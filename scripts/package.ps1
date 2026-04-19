$ErrorActionPreference = "Stop"

$root = Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..")
$dist = Join-Path $root "dist"
$zip = Join-Path $dist "ai-chatbot-markdown-exporter.zip"

if (Test-Path -LiteralPath $dist) {
  Remove-Item -LiteralPath $dist -Recurse -Force
}

New-Item -ItemType Directory -Path $dist | Out-Null

$items = @(
  "manifest.json",
  "README.md",
  "PRIVACY.md",
  "RELEASE_CHECKLIST.md",
  "popup",
  "src"
)

$staging = Join-Path $dist "extension"
New-Item -ItemType Directory -Path $staging | Out-Null

foreach ($item in $items) {
  Copy-Item -LiteralPath (Join-Path $root $item) -Destination $staging -Recurse
}

Compress-Archive -LiteralPath (Join-Path $staging "*") -DestinationPath $zip -Force
Write-Host "Created $zip"
