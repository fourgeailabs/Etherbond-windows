#Requires -RunAsAdministrator
<#
.SYNOPSIS
    Stops and cleanly uninstalls EtherBondService (v1.03.00) and restores automatic Windows interface metrics
    across all Ethernet, Wi-Fi, USB, and Bluetooth adapters.
#>

param(
    [switch]$SkipDirRemoval
)

$ServiceName = "EtherBondService"
$InstallDir = "$env:ProgramFiles\FourgeAILabs\EtherBond"

Write-Host "Uninstalling EtherBondService..." -ForegroundColor Yellow

Stop-Process -Name "EtherBond.Tray" -Force -ErrorAction SilentlyContinue

if (Get-Service -Name $ServiceName -ErrorAction SilentlyContinue) {
    Stop-Service -Name $ServiceName -Force -ErrorAction SilentlyContinue
    sc.exe delete $ServiceName | Out-Null
}

Remove-ItemProperty -Path "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run" -Name "EtherBondTray" -ErrorAction SilentlyContinue

# Restore automatic Windows interface metrics across all active physical media
$adapters = Get-NetAdapter | Where-Object {
    $_.InterfaceDescription -notmatch "Hyper-V|VMware|VirtualBox|Loopback|WSL|WireGuard"
}
foreach ($nic in $adapters) {
    Set-NetIPInterface -InterfaceAlias $nic.Name -AutomaticMetric Enabled -ErrorAction SilentlyContinue
}

if (-not $SkipDirRemoval -and (Test-Path $InstallDir)) {
    Remove-Item -Path $InstallDir -Recurse -Force -ErrorAction SilentlyContinue
}

Write-Host "EtherBond has been uninstalled cleanly." -ForegroundColor Green
