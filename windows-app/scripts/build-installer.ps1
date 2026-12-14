<#
.SYNOPSIS
    One-command build script for EtherBond Windows Installer (.exe) and Portable Archive (.zip).
    Runs seamlessly in GitHub Actions (windows-latest) or locally on Windows 10/11.
    Copyright (c) 2026 FourgeAI LABS. All Rights Reserved.
#>

param(
    [string]$Version = "1.02.00"
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$StagingDir = Join-Path $RepoRoot "release-staging"
$OutputDir = Join-Path $RepoRoot "dist-windows"

Write-Host "=== Building EtherBond v$Version Windows Installer (.exe) ===" -ForegroundColor Cyan

if (Test-Path $StagingDir) { Remove-Item $StagingDir -Recurse -Force }
if (Test-Path $OutputDir) { Remove-Item $OutputDir -Recurse -Force }
New-Item -ItemType Directory -Path "$StagingDir\Service" -Force | Out-Null
New-Item -ItemType Directory -Path "$StagingDir\Tray" -Force | Out-Null
New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null

# 1. Restore & publish self-contained win-x64 binaries
dotnet restore (Join-Path $RepoRoot "windows-app\EtherBond.sln")

dotnet publish (Join-Path $RepoRoot "windows-app\EtherBond.Service\EtherBond.Service.csproj") `
    -c Release -r win-x64 --self-contained true `
    -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true `
    -p:Version=$Version `
    -o "$StagingDir\Service"

dotnet publish (Join-Path $RepoRoot "windows-app\EtherBond.Tray\EtherBond.Tray.csproj") `
    -c Release -r win-x64 --self-contained true `
    -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true `
    -p:Version=$Version `
    -o "$StagingDir\Tray"

# 2. Stage scripts and docs for portable archive
Copy-Item -Path (Join-Path $RepoRoot "windows-app\scripts\install-service.ps1") -Destination $StagingDir -Force
Copy-Item -Path (Join-Path $RepoRoot "windows-app\scripts\uninstall-service.ps1") -Destination $StagingDir -Force
Copy-Item -Path (Join-Path $RepoRoot "README.md") -Destination $StagingDir -Force
Copy-Item -Path (Join-Path $RepoRoot "LICENSE") -Destination $StagingDir -Force

$PortableZip = Join-Path $OutputDir "EtherBond-v$Version-win-x64-portable.zip"
Compress-Archive -Path "$StagingDir\*" -DestinationPath $PortableZip -Force

# 3. Compile standalone one-click Windows Installer .exe via Inno Setup 6
$IsccCandidates = @(
    (Get-Command iscc.exe -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source -ErrorAction SilentlyContinue),
    "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe",
    "$env:ProgramFiles\Inno Setup 6\ISCC.exe"
) | Where-Object { $_ -and (Test-Path $_) }

$IsccPath = $IsccCandidates | Select-Object -First 1
if (-not $IsccPath) {
    throw "Inno Setup 6 (ISCC.exe) was not found. Install it via: choco install innosetup -y"
}

$IssScript = Join-Path $RepoRoot "windows-app\installer\EtherBondSetup.iss"
Write-Host "Compiling Setup .exe using $IsccPath..." -ForegroundColor Cyan
& $IsccPath "/DMyAppVersion=$Version" "/DStagingDir=$StagingDir" "/DOutputDir=$OutputDir" $IssScript

if ($LASTEXITCODE -ne 0) {
    throw "Inno Setup compilation failed with exit code $LASTEXITCODE"
}

# 4. Generate SHA-256 checksums for all release assets
$HashLines = Get-ChildItem -Path $OutputDir -File | Sort-Object Name | ForEach-Object {
    $hash = (Get-FileHash -Path $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $($_.Name)"
}
$HashLines | Set-Content -Path (Join-Path $OutputDir "SHA256SUMS.txt") -Encoding UTF8

Write-Host "=== Build Complete ===" -ForegroundColor Green
Get-ChildItem -Path $OutputDir -File | Format-Table Name, Length -AutoSize
