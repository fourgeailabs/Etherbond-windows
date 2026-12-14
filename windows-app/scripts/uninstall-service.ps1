#Requires -RunAsAdministrator
<#
.SYNOPSIS
    Stops and cleanly uninstalls EtherBondService and restores automatic Windows interface metrics.
#>

$ServiceName = "EtherBondService"
$InstallDir = "$env:ProgramFiles\FourgeAILabs\EtherBond"

Write-Host "Uninstalling EtherBondService..." -ForegroundColor Yellow

Stop-Process -Name "EtherBond.Tray" -Force -ErrorAction SilentlyContinue

if (Get-Service -Name $ServiceName -ErrorAction SilentlyContinue) {
    Stop-Service -Name $ServiceName -Force -ErrorAction SilentlyContinue
    sc.exe delete $ServiceName | Out-Null
}

Remove-ItemProperty -Path "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run" -Name "EtherBondTray" -ErrorAction SilentlyContinue

# Restore automatic Windows interface metrics
$ethAdapters = Get-NetAdapter -Physical | Where-Object { $_.MediaType -match "802.3" }
foreach ($nic in $ethAdapters) {
    Set-NetIPInterface -InterfaceAlias $nic.Name -AutomaticMetric Enabled -ErrorAction SilentlyContinue
}

if (Test-Path $InstallDir) {
    Remove-Item -Path $InstallDir -Recurse -Force -ErrorAction SilentlyContinue
}

Write-Host "EtherBond has been uninstalled cleanly." -ForegroundColor Green
