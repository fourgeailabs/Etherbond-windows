<#
.SYNOPSIS
    One-command build script for EtherBond Windows Installer (.exe) and Portable Archive (.zip).
    Builds the React Web Dashboard into Service/wwwroot so http://localhost:3000 works out of the box
    with zero Node.js installation required on the end user's Windows PC.
    Copyright (c) 2026 FourgeAI LABS. All Rights Reserved.
#>

param(
    [string]$Version = "1.03.00"
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$StagingDir = Join-Path $RepoRoot "release-staging"
$OutputDir = Join-Path $RepoRoot "dist-windows"

Write-Host "=== Building EtherBond v$Version Windows Installer (.exe) ===" -ForegroundColor Cyan

if (Test-Path $StagingDir) { Remove-Item $StagingDir -Recurse -Force }
if (Test-Path $OutputDir) { Remove-Item $OutputDir -Recurse -Force }
New-Item -ItemType Directory -Path "$StagingDir\Service\wwwroot" -Force | Out-Null
New-Item -ItemType Directory -Path "$StagingDir\Tray" -Force | Out-Null
New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null

# 1. Build the React Web Dashboard (dist/). It is copied into Service/wwwroot
#    only AFTER the Service publish completes (step 2 below): dotnet publish for
#    a Web SDK project manages the wwwroot of its own output folder, so a bundle
#    staged there before publish is not guaranteed to survive publish.
$WebDistDir = $null
if (Test-Path (Join-Path $RepoRoot "package.json")) {
    Write-Host "Building embedded Web Dashboard UI (dist/)..." -ForegroundColor Cyan
    Push-Location $RepoRoot
    try {
        if (Test-Path (Join-Path $RepoRoot "package-lock.json")) {
            npm ci
        } else {
            npm install
        }
        if ($LASTEXITCODE -ne 0) { throw "npm install failed with exit code $LASTEXITCODE" }

        npm run build
        if ($LASTEXITCODE -ne 0) { throw "npm run build failed with exit code $LASTEXITCODE" }
    }
    finally {
        Pop-Location
    }

    $WebDistDir = Join-Path $RepoRoot "dist"
    if (-not (Test-Path (Join-Path $WebDistDir "index.html"))) {
        throw "Expected compiled web dashboard at $WebDistDir\index.html"
    }
}

# 2. Restore & publish self-contained win-x64 binaries
dotnet restore (Join-Path $RepoRoot "windows-app\EtherBond.sln")
if ($LASTEXITCODE -ne 0) { throw "dotnet restore failed with exit code $LASTEXITCODE" }

dotnet publish (Join-Path $RepoRoot "windows-app\EtherBond.Service\EtherBond.Service.csproj") `
    -c Release -r win-x64 --self-contained true `
    -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true `
    -p:Version=$Version `
    -o "$StagingDir\Service"
if ($LASTEXITCODE -ne 0) { throw "dotnet publish EtherBond.Service failed with exit code $LASTEXITCODE" }

# 2b. Copy the Web Dashboard bundle into the published Service wwwroot, now that
#     publish has finished and can no longer remove it, then prove it is really
#     there. A build that ships a Service folder without its dashboard must fail
#     loudly here, never go green.
if ($WebDistDir) {
    Write-Host "Bundling Web Dashboard UI into published Service/wwwroot..." -ForegroundColor Cyan
    New-Item -ItemType Directory -Path "$StagingDir\Service\wwwroot" -Force | Out-Null
    Copy-Item -Path "$WebDistDir\*" -Destination "$StagingDir\Service\wwwroot\" -Recurse -Force

    $StagedIndex = Join-Path $StagingDir "Service\wwwroot\index.html"
    if (-not (Test-Path $StagedIndex) -or (Get-Item $StagedIndex).Length -eq 0) {
        throw "Web Dashboard bundle missing after publish: $StagedIndex does not exist or is empty. Refusing to package a dashboardless Service folder."
    }
    if (-not (Test-Path (Join-Path $StagingDir "Service\wwwroot\assets"))) {
        throw "Web Dashboard assets folder missing after publish: $StagingDir\Service\wwwroot\assets. Refusing to package a dashboardless Service folder."
    }
}

dotnet publish (Join-Path $RepoRoot "windows-app\EtherBond.Tray\EtherBond.Tray.csproj") `
    -c Release -r win-x64 --self-contained true `
    -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true `
    -p:Version=$Version `
    -o "$StagingDir\Tray"
if ($LASTEXITCODE -ne 0) { throw "dotnet publish EtherBond.Tray failed with exit code $LASTEXITCODE" }

# 3. Stage scripts and docs for portable archive
Copy-Item -Path (Join-Path $RepoRoot "windows-app\scripts\install-service.ps1") -Destination $StagingDir -Force
Copy-Item -Path (Join-Path $RepoRoot "windows-app\scripts\uninstall-service.ps1") -Destination $StagingDir -Force
Copy-Item -Path (Join-Path $RepoRoot "README.md") -Destination $StagingDir -Force
Copy-Item -Path (Join-Path $RepoRoot "LICENSE") -Destination $StagingDir -Force

$PortableZip = Join-Path $OutputDir "EtherBond-v$Version-win-x64-portable.zip"
Compress-Archive -Path "$StagingDir\*" -DestinationPath $PortableZip -Force

# 4. Compile standalone one-click Windows Installer .exe via Inno Setup 6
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

# 5. Generate SHA-256 checksums for all release assets
$HashLines = Get-ChildItem -Path $OutputDir -File | Sort-Object Name | ForEach-Object {
    $hash = (Get-FileHash -Path $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $($_.Name)"
}
$HashLines | Set-Content -Path (Join-Path $OutputDir "SHA256SUMS.txt") -Encoding UTF8

Write-Host "=== Build Complete ===" -ForegroundColor Green
Get-ChildItem -Path $OutputDir -File | Format-Table Name, Length -AutoSize
