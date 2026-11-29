#requires -Version 5.1
# Legacy Windows entry point: never run the pre-2.0.23 packaging algorithm.
[CmdletBinding()]
param([string]$RepoPath = '', [string]$OutputDirectory = '')
$ErrorActionPreference = 'Stop'
if (-not $RepoPath) { $RepoPath = Join-Path $PSScriptRoot '..\..' }
$root = (Resolve-Path -LiteralPath $RepoPath).Path
if ($OutputDirectory) { throw 'Le ZIP de test est desormais produit dans dist/. Utiliser GitHub Actions pour une publication officielle.' }
foreach ($cmd in @('node','npm','python3','zip','unzip')) {
  if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) { throw "Outil absent : $cmd. Utiliser GitHub Actions ou un environnement Linux/WSL avec Node, Python, zip et unzip." }
}
Push-Location -LiteralPath $root
try {
  & npm run build:release
  if ($LASTEXITCODE -ne 0) { throw "Construction locale en echec : $LASTEXITCODE" }
  Write-Host 'ZIP de test dans dist/. La validation LevelDB et les tests complets restent obligatoires dans GitHub Actions.'
} finally { Pop-Location }
