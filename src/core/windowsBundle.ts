import type { AppSettings, BondingMode, ConnectionRule, EthernetAdapter } from './types';
import { APP_VERSION } from './bondingEngine';
import { buildZipArchive, type ZipEntryInput } from './zipBuilder';

import slnRaw from '../../windows-app/EtherBond.sln?raw';
import coreCsprojRaw from '../../windows-app/EtherBond.Core/EtherBond.Core.csproj?raw';
import bondConfigCsRaw from '../../windows-app/EtherBond.Core/Models/BondConfig.cs?raw';
import trafficEngineCsRaw from '../../windows-app/EtherBond.Core/Engine/TrafficDistributionEngine.cs?raw';
import serviceCsprojRaw from '../../windows-app/EtherBond.Service/EtherBond.Service.csproj?raw';
import serviceProgramCsRaw from '../../windows-app/EtherBond.Service/Program.cs?raw';
import bondingWorkerCsRaw from '../../windows-app/EtherBond.Service/BondingWorker.cs?raw';
import proxyServerCsRaw from '../../windows-app/EtherBond.Service/MultiPathProxyServer.cs?raw';
import trayCsprojRaw from '../../windows-app/EtherBond.Tray/EtherBond.Tray.csproj?raw';
import trayProgramCsRaw from '../../windows-app/EtherBond.Tray/Program.cs?raw';
import trayContextCsRaw from '../../windows-app/EtherBond.Tray/TrayApplicationContext.cs?raw';
import installPs1Raw from '../../windows-app/scripts/install-service.ps1?raw';
import uninstallPs1Raw from '../../windows-app/scripts/uninstall-service.ps1?raw';
import buildInstallerPs1Raw from '../../windows-app/scripts/build-installer.ps1?raw';
import innoSetupRaw from '../../windows-app/installer/EtherBondSetup.iss?raw';
import buildWorkflowYmlRaw from '../../.github/workflows/build-windows.yml?raw';
import readmeRaw from '../../README.md?raw';
import licenseRaw from '../../LICENSE?raw';

export const LICENSE_TEXT = licenseRaw;

function mapStrategyName(mode: BondingMode): string {
  switch (mode) {
    case 'same-router-multipath':
      return 'SameRouterMultiPath';
    case 'weighted-least-loaded':
      return 'WeightedLeastLoaded';
    case 'switch-independent-team':
      return 'SwitchIndependentTeam';
    case 'active-passive-failover':
      return 'ActivePassiveFailover';
    case 'relay-packet-striping':
      return 'RelayPacketStriping';
  }
}

export function generateCustomAppSettingsJson(
  mode: BondingMode,
  settings: AppSettings,
  adapters: EthernetAdapter[],
  rules: ConnectionRule[]
): string {
  const payload = {
    Logging: {
      LogLevel: {
        Default: 'Information',
        'Microsoft.Hosting.Lifetime': 'Information',
      },
    },
    EtherBond: {
      Version: APP_VERSION,
      Strategy: mapStrategyName(mode),
      EnabledMedia: {
        Ethernet: settings.enabledMedia.ethernet,
        WiFi: settings.enabledMedia.wifi,
        Usb: settings.enabledMedia.usb,
        Bluetooth: settings.enabledMedia.bluetooth,
      },
      DashboardPort: 3000,
      LocalProxyPort: settings.localProxyPort,
      TelemetryIntervalMs: settings.pollingIntervalMs,
      EqualizeInterfaceMetrics: settings.equalizeInterfaceMetrics,
      EnableSmbMultichannel: settings.enableSmbMultichannel,
      AutoFailoverEnabled: settings.autoFailoverEnabled,
      FailoverThresholdMs: settings.failoverThresholdMs,
      PacketLossFailoverPct: settings.packetLossFailoverPct,
      RelayEndpoint: settings.relayEndpoint,
      Adapters: adapters.map((a) => ({
        InterfaceId: a.id,
        Alias: a.name,
        Medium:
          a.medium === 'wifi'
            ? 'WiFi'
            : a.medium === 'usb'
              ? 'Usb'
              : a.medium === 'bluetooth'
                ? 'Bluetooth'
                : 'Ethernet',
        Enabled: a.enabled,
        Priority: a.priority,
        Weight: a.weight,
        InterfaceMetric: a.interfaceMetric,
        Mtu: a.mtu,
      })),
      Rules: rules.map((r) => ({
        Name: r.name,
        ProcessName: r.processName,
        PortRange: r.portRange,
        Protocol: r.protocol,
        Action: r.action,
        TargetAdapterAlias: r.targetAdapterId
          ? adapters.find((a) => a.id === r.targetAdapterId)?.name ?? null
          : null,
        Enabled: r.enabled,
      })),
    },
  };

  return JSON.stringify(payload, null, 2);
}

export interface InspectableSourceFile {
  id: string;
  label: string;
  path: string;
  language: string;
  description: string;
  content: string;
}

export function getInspectableSourceFiles(customAppSettingsJson: string): InspectableSourceFile[] {
  return [
    {
      id: 'workflow',
      label: 'build-windows.yml',
      path: '.github/workflows/build-windows.yml',
      language: 'GitHub Actions YAML',
      description: 'Automated GitHub Actions pipeline compiling the standalone Windows Setup .exe installer and publishing it to GitHub Releases.',
      content: buildWorkflowYmlRaw,
    },
    {
      id: 'inno',
      label: 'EtherBondSetup.iss',
      path: 'windows-app/installer/EtherBondSetup.iss',
      language: 'Inno Setup 6',
      description: 'One-click Windows Setup wizard script bundling EtherBondService (boot-start), EtherBond.Tray, and Add/Remove Programs uninstaller.',
      content: innoSetupRaw,
    },
    {
      id: 'build-ps1',
      label: 'build-installer.ps1',
      path: 'windows-app/scripts/build-installer.ps1',
      language: 'PowerShell',
      description: 'Unified CI & local build script publishing self-contained win-x64 binaries, compiling Setup .exe, portable ZIP, and SHA256SUMS.txt.',
      content: buildInstallerPs1Raw,
    },
    {
      id: 'program',
      label: 'Program.cs (Web Host)',
      path: 'windows-app/EtherBond.Service/Program.cs',
      language: 'C# (.NET 8 Web)',
      description: 'Embedded loopback-only Kestrel server hosting the React dashboard at http://localhost:3000 and live /api/telemetry inside EtherBondService.',
      content: serviceProgramCsRaw,
    },
    {
      id: 'engine',
      label: 'TrafficDistributionEngine.cs',
      path: 'windows-app/EtherBond.Core/Engine/TrafficDistributionEngine.cs',
      language: 'C# (.NET 8)',
      description: 'Core all-network traffic balancer across Ethernet, Wi-Fi, USB, and Bluetooth with same-router detection and failover.',
      content: trafficEngineCsRaw,
    },
    {
      id: 'worker',
      label: 'BondingWorker.cs',
      path: 'windows-app/EtherBond.Service/BondingWorker.cs',
      language: 'C# (.NET 8)',
      description: 'Boot-start Windows Service loop: equalizes metrics, enables SMB Multichannel, runs gateway health pings, and streams telemetry over Named Pipe.',
      content: bondingWorkerCsRaw,
    },
    {
      id: 'proxy',
      label: 'MultiPathProxyServer.cs',
      path: 'windows-app/EtherBond.Service/MultiPathProxyServer.cs',
      language: 'C# (.NET 8)',
      description: 'Local SOCKS5 flow-striping proxy explicitly binding each outbound TCP socket to a distinct physical adapter IP.',
      content: proxyServerCsRaw,
    },
    {
      id: 'tray',
      label: 'TrayApplicationContext.cs',
      path: 'windows-app/EtherBond.Tray/TrayApplicationContext.cs',
      language: 'C# (WinForms)',
      description: 'Native Windows System Tray icon renderer drawing live Download/Upload speed bars and connecting via Named Pipe IPC.',
      content: trayContextCsRaw,
    },
    {
      id: 'install',
      label: 'install-service.ps1',
      path: 'windows-app/scripts/install-service.ps1',
      language: 'PowerShell',
      description: 'Administrator setup script registering EtherBondService with Automatic boot startup, crash recovery, and Tray autostart.',
      content: installPs1Raw,
    },
    {
      id: 'config',
      label: 'appsettings.json (Live)',
      path: 'windows-app/EtherBond.Service/appsettings.json',
      language: 'JSON',
      description: 'Live generated service configuration reflecting your current bonding mode, media filters, adapter priorities, and connection rules.',
      content: customAppSettingsJson,
    },
  ];
}

export function downloadWindowsBundleZip(
  mode: BondingMode,
  settings: AppSettings,
  adapters: EthernetAdapter[],
  rules: ConnectionRule[]
): number {
  const customConfig = generateCustomAppSettingsJson(mode, settings, adapters, rules);

  const entries: ZipEntryInput[] = [
    { path: 'EtherBond/.github/workflows/build-windows.yml', content: buildWorkflowYmlRaw },
    { path: 'EtherBond/windows-app/EtherBond.sln', content: slnRaw },
    { path: 'EtherBond/windows-app/EtherBond.Core/EtherBond.Core.csproj', content: coreCsprojRaw },
    { path: 'EtherBond/windows-app/EtherBond.Core/Models/BondConfig.cs', content: bondConfigCsRaw },
    { path: 'EtherBond/windows-app/EtherBond.Core/Engine/TrafficDistributionEngine.cs', content: trafficEngineCsRaw },
    { path: 'EtherBond/windows-app/EtherBond.Service/EtherBond.Service.csproj', content: serviceCsprojRaw },
    { path: 'EtherBond/windows-app/EtherBond.Service/Program.cs', content: serviceProgramCsRaw },
    { path: 'EtherBond/windows-app/EtherBond.Service/BondingWorker.cs', content: bondingWorkerCsRaw },
    { path: 'EtherBond/windows-app/EtherBond.Service/MultiPathProxyServer.cs', content: proxyServerCsRaw },
    { path: 'EtherBond/windows-app/EtherBond.Service/appsettings.json', content: customConfig },
    { path: 'EtherBond/windows-app/EtherBond.Tray/EtherBond.Tray.csproj', content: trayCsprojRaw },
    { path: 'EtherBond/windows-app/EtherBond.Tray/Program.cs', content: trayProgramCsRaw },
    { path: 'EtherBond/windows-app/EtherBond.Tray/TrayApplicationContext.cs', content: trayContextCsRaw },
    { path: 'EtherBond/windows-app/installer/EtherBondSetup.iss', content: innoSetupRaw },
    { path: 'EtherBond/windows-app/scripts/build-installer.ps1', content: buildInstallerPs1Raw },
    { path: 'EtherBond/windows-app/scripts/install-service.ps1', content: installPs1Raw },
    { path: 'EtherBond/windows-app/scripts/uninstall-service.ps1', content: uninstallPs1Raw },
    { path: 'EtherBond/README.md', content: readmeRaw },
    { path: 'EtherBond/LICENSE', content: licenseRaw },
  ];

  const zipBytes = buildZipArchive(entries);
  const blob = new Blob([zipBytes as BlobPart], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `EtherBond-v${APP_VERSION}-Windows-Source-Bundle.zip`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return entries.length;
}
