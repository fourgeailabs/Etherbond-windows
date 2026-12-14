#Requires -RunAsAdministrator
<#
.SYNOPSIS
    Installs EtherBond v1.03.00 as an automatic boot-start Windows Service
    and configures all-network aggregation (Ethernet, Wi-Fi, USB, Bluetooth PAN) + System Tray startup.
    Copyright (c) 2026 FourgeAI LABS. All Rights Reserved.
#>

param(
    [string]$InstallDir = "$env:ProgramFiles\FourgeAILabs\EtherBond"
)

$ErrorActionPreference = "Stop"
$ServiceName = "EtherBondService"
$DisplayName = "EtherBond Multi-Network Bonding Service"

# Log everything to a file. The Inno installer runs this script hidden and
# does not check its exit code, so without a log a registration failure leaves
# no trace anywhere: the install appears to succeed and the PC simply has no
# EtherBondService. The transcript is that trace.
$InstallLogPath = "$env:ProgramData\EtherBond\install-service.log"
New-Item -ItemType Directory -Path (Split-Path $InstallLogPath) -Force | Out-Null
Start-Transcript -Path $InstallLogPath -Append | Out-Null

Write-Host "Installing EtherBond v1.03.00 to $InstallDir..." -ForegroundColor Cyan

New-Item -ItemType Directory -Path "$InstallDir\Service" -Force | Out-Null
New-Item -ItemType Directory -Path "$InstallDir\Tray" -Force | Out-Null

# Copy compiled artifacts if running from release folder
if (Test-Path ".\Service\EtherBond.Service.exe") {
    Copy-Item ".\Service\*" "$InstallDir\Service\" -Recurse -Force
}
if (Test-Path ".\Tray\EtherBond.Tray.exe") {
    Copy-Item ".\Tray\*" "$InstallDir\Tray\" -Recurse -Force
}

$ServiceExe = "$InstallDir\Service\EtherBond.Service.exe"
$TrayExe = "$InstallDir\Tray\EtherBond.Tray.exe"

# Stop and remove any previous installation cleanly
if (Get-Service -Name $ServiceName -ErrorAction SilentlyContinue) {
    Write-Host "Stopping existing $ServiceName..." -ForegroundColor Yellow
    Stop-Service -Name $ServiceName -Force -ErrorAction SilentlyContinue
    sc.exe delete $ServiceName | Out-Null
    Start-Sleep -Seconds 2
}

# Register Windows Service with Automatic Boot Startup
Write-Host "Registering $ServiceName (StartupType = Automatic)..." -ForegroundColor Cyan
New-Service `
    -Name $ServiceName `
    -BinaryPathName "`"$ServiceExe`"" `
    -DisplayName $DisplayName `
    -Description "Combines all available network connections (Ethernet, Wi-Fi, USB, Bluetooth), even on the same router, for faster aggregated throughput and automatic failover. Created by FourgeAI LABS." `
    -StartupType Automatic | Out-Null

# Configure automatic recovery on crash (restart after 5s, 10s, 30s)
sc.exe failure $ServiceName reset= 86400 actions= restart/5000/restart/10000/restart/30000 | Out-Null

# Save the pre-EtherBond interface metrics, RSS state, and SMB Multichannel setting
# before changing any of them, so uninstall-service.ps1 can restore the machine
# exactly as it was. An existing file is never overwritten: it holds the true
# originals captured before the very first EtherBond change.
$OriginalSettingsPath = "$env:ProgramData\EtherBond\original-settings.json"
$activeAdapters = Get-NetAdapter | Where-Object {
    $_.Status -eq "Up" -and
    $_.InterfaceDescription -notmatch "Hyper-V|VMware|VirtualBox|Loopback|WSL|WireGuard"
}
if (-not (Test-Path $OriginalSettingsPath)) {
    $savedMetrics = @()
    $savedRss = @()
    foreach ($nic in $activeAdapters) {
        foreach ($fam in @("IPv4", "IPv6")) {
            $iface = Get-NetIPInterface -InterfaceAlias $nic.Name -AddressFamily $fam -ErrorAction SilentlyContinue | Select-Object -First 1
            if ($iface) {
                $savedMetrics += [pscustomobject]@{
                    Name            = $nic.Name
                    AddressFamily   = $fam
                    InterfaceMetric = [int]$iface.InterfaceMetric
                    AutomaticMetric = $iface.AutomaticMetric.ToString()
                }
            }
        }
        $rssState = Get-NetAdapterRss -Name $nic.Name -ErrorAction SilentlyContinue
        if ($rssState) {
            $savedRss += [pscustomobject]@{ Name = $nic.Name; Enabled = [bool]$rssState.Enabled }
        }
    }
    $smbConfig = Get-SmbClientConfiguration -ErrorAction SilentlyContinue
    $savedSettings = [pscustomobject]@{
        AdapterMetrics         = $savedMetrics
        Rss                    = $savedRss
        SmbMultiChannelEnabled = if ($smbConfig) { [bool]$smbConfig.EnableMultiChannel } else { $null }
    }
    New-Item -ItemType Directory -Path (Split-Path $OriginalSettingsPath) -Force | Out-Null
    $savedSettings | ConvertTo-Json -Depth 4 | Set-Content -Path $OriginalSettingsPath -Encoding UTF8
    Write-Host "Saved original adapter settings to $OriginalSettingsPath" -ForegroundColor Gray
}

# Equalize interface metrics across all active physical connections (Ethernet, Wi-Fi, USB, Bluetooth)
Write-Host "Applying multi-network metric equalization & SMB Multichannel across all available adapters..." -ForegroundColor Cyan
foreach ($nic in $activeAdapters) {
    Write-Host "  -> Tuning $($nic.Name) ($($nic.InterfaceDescription), $($nic.LinkSpeed))" -ForegroundColor Gray
    Set-NetIPInterface -InterfaceAlias $nic.Name -InterfaceMetric 10 -ErrorAction SilentlyContinue
    Enable-NetAdapterRss -Name $nic.Name -ErrorAction SilentlyContinue
}
Set-SmbClientConfiguration -EnableMultiChannel $true -Confirm:$false -ErrorAction SilentlyContinue

# Start boot service immediately, then verify it actually reached Running.
# A registered service that failed to start used to pass silently here, and the
# installer then claimed success while http://localhost:3000 refused every
# connection. Report the truth instead.
Write-Host "Starting $ServiceName..." -ForegroundColor Cyan
try {
    Start-Service -Name $ServiceName -ErrorAction Stop
}
catch {
    Write-Warning "Start-Service reported: $($_.Exception.Message)"
}
$serviceStatus = (Get-Service -Name $ServiceName).Status
for ($i = 0; $i -lt 10 -and $serviceStatus -ne "Running"; $i++) {
    Start-Sleep -Seconds 1
    $serviceStatus = (Get-Service -Name $ServiceName).Status
}
$serviceRunning = $serviceStatus -eq "Running"
if (-not $serviceRunning) {
    Write-Warning "$ServiceName is NOT running (status: $serviceStatus). The Web Dashboard at http://localhost:3000 will not load until the service runs. Check Windows Logs, Application in Event Viewer for EtherBondService errors, then try: Start-Service $ServiceName"
}

# Register System Tray app to launch automatically on user login
$RunKey = "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run"
Set-ItemProperty -Path $RunKey -Name "EtherBondTray" -Value "`"$TrayExe`""

if ($serviceRunning) {
    Write-Host "EtherBond v1.03.00 installed and running! All active Ethernet, Wi-Fi, USB, and Bluetooth links will bond automatically at boot." -ForegroundColor Green
} else {
    Write-Warning "EtherBond v1.03.00 is installed, but $ServiceName is not running yet (status: $serviceStatus). See the warning above."
}

Stop-Transcript | Out-Null
if (-not $serviceRunning) {
    # Exit nonzero so any caller that does check can tell registration or
    # startup failed. The Inno installer additionally verifies the service
    # exists after this script runs and reports the failure visibly.
    exit 1
}
