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

# Restore the exact pre-EtherBond settings when the installer or service saved
# them (original interface metrics, RSS state, and SMB Multichannel setting).
# The saved file is deleted only after a successful restore. When no saved file
# exists, fall back to the previous behaviour of automatic interface metrics.
$OriginalSettingsPath = "$env:ProgramData\EtherBond\original-settings.json"
$restoredFromFile = $false
if (Test-Path $OriginalSettingsPath) {
    try {
        $savedSettings = Get-Content -Path $OriginalSettingsPath -Raw | ConvertFrom-Json
        foreach ($metric in $savedSettings.AdapterMetrics) {
            if ($metric.AutomaticMetric -eq "Enabled") {
                Set-NetIPInterface -InterfaceAlias $metric.Name -AddressFamily $metric.AddressFamily -AutomaticMetric Enabled -ErrorAction SilentlyContinue
            } elseif ($null -ne $metric.InterfaceMetric) {
                Set-NetIPInterface -InterfaceAlias $metric.Name -AddressFamily $metric.AddressFamily -InterfaceMetric $metric.InterfaceMetric -ErrorAction SilentlyContinue
            }
        }
        foreach ($rss in $savedSettings.Rss) {
            if ($rss.Enabled) {
                Enable-NetAdapterRss -Name $rss.Name -ErrorAction SilentlyContinue
            } else {
                Disable-NetAdapterRss -Name $rss.Name -ErrorAction SilentlyContinue
            }
        }
        if ($null -ne $savedSettings.SmbMultiChannelEnabled) {
            Set-SmbClientConfiguration -EnableMultiChannel $savedSettings.SmbMultiChannelEnabled -Confirm:$false -ErrorAction SilentlyContinue
        }
        $restoredFromFile = $true
        Write-Host "Restored original adapter settings from $OriginalSettingsPath" -ForegroundColor Gray
    } catch {
        Write-Host "Could not restore saved adapter settings ($($_.Exception.Message)); falling back to automatic metrics." -ForegroundColor Yellow
    }
}

if ($restoredFromFile) {
    Remove-Item -Path $OriginalSettingsPath -Force -ErrorAction SilentlyContinue
} else {
    # Restore automatic Windows interface metrics across all active physical media
    $adapters = Get-NetAdapter | Where-Object {
        $_.InterfaceDescription -notmatch "Hyper-V|VMware|VirtualBox|Loopback|WSL|WireGuard"
    }
    foreach ($nic in $adapters) {
        Set-NetIPInterface -InterfaceAlias $nic.Name -AutomaticMetric Enabled -ErrorAction SilentlyContinue
    }
}

if (-not $SkipDirRemoval -and (Test-Path $InstallDir)) {
    Remove-Item -Path $InstallDir -Recurse -Force -ErrorAction SilentlyContinue
}

Write-Host "EtherBond has been uninstalled cleanly." -ForegroundColor Green
