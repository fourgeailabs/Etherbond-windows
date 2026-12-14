import type {
  AdapterPriority,
  AppSettings,
  BondingMode,
  ConnectionMedium,
  ConnectionRule,
  EthernetAdapter,
  NetworkEventLog,
  ReleaseNote,
  SpeedUnit,
  ThroughputSample,
  UsageLogPeriod,
  WorkloadProfile,
} from './types';

export const APP_VERSION = '1.03.00';
export const APP_CREATOR = 'FourgeAI LABS';
export const CREATOR_GITHUB_URL = 'https://github.com/fourgeailabs';

export const MEDIUM_LABELS: Record<ConnectionMedium, string> = {
  ethernet: 'Ethernet',
  wifi: 'Wi-Fi',
  usb: 'USB',
  bluetooth: 'Bluetooth',
};

export const MEDIUM_SHORT_LABELS: Record<ConnectionMedium, string> = {
  ethernet: 'ETH',
  wifi: 'Wi-Fi',
  usb: 'USB',
  bluetooth: 'BT',
};

export const MEDIUM_EFFICIENCY: Record<ConnectionMedium, number> = {
  ethernet: 0.94,
  wifi: 0.72,
  usb: 0.85,
  bluetooth: 0.7,
};

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: '1.03.00',
    date: 'December 2026',
    title: 'Embedded Local Web Dashboard Server (localhost:3000) & Live Telemetry API',
    isCurrent: true,
    highlights: [
      'Fixed ERR_CONNECTION_REFUSED when opening http://localhost:3000 from the Windows System Tray by embedding an ASP.NET Core Kestrel HTTP server directly inside EtherBondService.',
      'Configured loopback-only listening on both IPv4 (127.0.0.1:3000) and IPv6 ([::1]:3000) so Microsoft Edge, Chrome, and Firefox connect immediately at boot with zero external network exposure.',
      'Updated build-installer.ps1 and .github/workflows/build-windows.yml (with Node.js 20) to compile the React Web Dashboard into Service/wwwroot and package it directly inside EtherBond-Setup-v1.03.00-x64.exe.',
      'Added read-only /api/health and /api/telemetry endpoints on EtherBondService and wired the dashboard to automatically stream real Windows adapter speeds when opened from the installed service.',
    ],
  },
  {
    version: '1.02.00',
    date: 'December 2026',
    title: 'One-Click Windows Setup (.exe) & GitHub Automated Release Builder',
    isCurrent: false,
    highlights: [
      'Added an Inno Setup 6 installer script (EtherBondSetup.iss) that compiles a single standalone UAC-elevated Windows Setup wizard (EtherBond-Setup-v1.02.00-x64.exe) for effortless end-user download and installation.',
      'Upgraded the GitHub Actions workflow (.github/workflows/build-windows.yml) with one-command manual dispatch (gh workflow run build-windows.yml) and tag-triggered builds that automatically compile and attach the Setup .exe, portable ZIP, and SHA256SUMS.txt to GitHub Releases.',
      'Added a unified PowerShell build script (build-installer.ps1) and enhanced uninstall-service.ps1 with Add/Remove Programs uninstaller support and automatic metric restoration across all Ethernet, Wi-Fi, USB, and Bluetooth adapters.',
      'Added copyable GitHub Actions and PowerShell .exe build commands directly inside Service & Export alongside inspectable workflow and installer script tabs.',
    ],
  },
  {
    version: '1.01.00',
    date: 'December 2026',
    title: 'All-Network Aggregation — Ethernet, Wi-Fi, USB & Bluetooth',
    isCurrent: false,
    highlights: [
      'Expanded the core Windows traffic distribution engine to discover and combine ALL available physical network connections simultaneously: Ethernet, Wi-Fi (802.11ax/6E), USB (RNDIS / USB-C Tethering & Dongles), and Bluetooth PAN.',
      'Added medium-aware throughput efficiency modeling and scheduling so wired Ethernet, wireless Wi-Fi, USB tethering, and Bluetooth links balance intelligently across both shared same-router gateways and multi-ISP/cellular gateways.',
      'Added global Connection Media Pool controls (Ethernet, Wi-Fi, USB, Bluetooth) in Adapters & Bonding and live medium indicators in the Windows System Tray flyout.',
      'Updated the native Windows C#/.NET 8 Service (TrafficDistributionEngine.cs, BondingWorker.cs) and PowerShell boot installer to equalize metrics and auto-bond all enabled physical media types.',
    ],
  },
  {
    version: '1.00.00',
    date: 'December 2026',
    title: 'Initial Release — Windows Multi-Ethernet Bonding Suite',
    isCurrent: false,
    highlights: [
      'Core multi-NIC traffic distribution engine combining multiple physical Ethernet adapters—even when plugged into the same router/subnet—via explicit per-NIC socket binding, interface metric equalization, RSS, and SMB Multichannel.',
      'Native Windows Service (EtherBondService) configured for Automatic boot startup under LocalSystem with crash auto-recovery and Named Pipe IPC telemetry.',
      'Real-time Windows System Tray application with dynamic dual-bar speed icon, interactive flyout monitor, and live combined upload/download readouts.',
      'Full configuration dashboard with Ethernet adapter prioritization, weight balancing, automatic sub-second failover, per-app/port connection rules, and historical network usage logs with CSV export.',
      'Built-in Windows C# / .NET 8 source & PowerShell boot-service bundle exporter pre-loaded with your active appsettings.json configuration.',
    ],
  },
];

export const INITIAL_SETTINGS: AppSettings = {
  speedUnit: 'Mbps',
  trayIconStyle: 'dual-bars',
  pollingIntervalMs: 500,
  startServiceAtBoot: true,
  startTrayAtLogin: true,
  startMinimizedToTray: true,
  autoFailoverEnabled: true,
  failoverThresholdMs: 250,
  packetLossFailoverPct: 3.5,
  sameRouterArpIsolation: true,
  equalizeInterfaceMetrics: true,
  enableSmbMultichannel: true,
  enabledMedia: {
    ethernet: true,
    wifi: true,
    usb: true,
    bluetooth: true,
  },
  localProxyPort: 10808,
  relayEndpoint: 'udp://relay.example.net:51820',
  theme: 'dark',
};

export const INITIAL_ADAPTERS: EthernetAdapter[] = [
  {
    id: 'eth-1',
    name: 'Ethernet 1',
    medium: 'ethernet',
    mediumDetail: '1GbE Wired LAN',
    hardwareName: 'Intel(R) Ethernet Controller I225-V #1',
    macAddress: 'D8:5E:D3:4A:19:02',
    ipAddress: '192.168.1.104',
    subnetMask: '255.255.255.0',
    gateway: '192.168.1.1',
    linkSpeedMbps: 1000,
    enabled: true,
    status: 'connected',
    priority: 1,
    weight: 40,
    interfaceMetric: 10,
    mtu: 1500,
    rssEnabled: true,
    smbMultichannel: true,
    latencyMs: 1.4,
    packetLossPct: 0.0,
    downloadMbps: 342.8,
    uploadMbps: 96.4,
    totalDownloadedGB: 418.6,
    totalUploadedGB: 124.2,
    packetsDispatched: 18492014,
  },
  {
    id: 'eth-2',
    name: 'Ethernet 2',
    medium: 'ethernet',
    mediumDetail: '1GbE Wired LAN',
    hardwareName: 'Realtek PCIe 2.5GbE Family Controller',
    macAddress: '74:56:3C:8B:62:E1',
    ipAddress: '192.168.1.105',
    subnetMask: '255.255.255.0',
    gateway: '192.168.1.1',
    linkSpeedMbps: 1000,
    enabled: true,
    status: 'connected',
    priority: 1,
    weight: 40,
    interfaceMetric: 10,
    mtu: 1500,
    rssEnabled: true,
    smbMultichannel: true,
    latencyMs: 1.7,
    packetLossPct: 0.0,
    downloadMbps: 329.4,
    uploadMbps: 91.8,
    totalDownloadedGB: 396.1,
    totalUploadedGB: 118.9,
    packetsDispatched: 17654280,
  },
  {
    id: 'wifi-1',
    name: 'Wi-Fi 6E',
    medium: 'wifi',
    mediumDetail: '6 GHz · 160 MHz · 92% signal',
    hardwareName: 'Intel(R) Wi-Fi 6E AX211 160MHz',
    macAddress: 'A4:6B:B6:21:9F:34',
    ipAddress: '192.168.1.108',
    subnetMask: '255.255.255.0',
    gateway: '192.168.1.1',
    linkSpeedMbps: 1200,
    signalStrengthPct: 92,
    enabled: true,
    status: 'connected',
    priority: 2,
    weight: 30,
    interfaceMetric: 10,
    mtu: 1500,
    rssEnabled: true,
    smbMultichannel: false,
    latencyMs: 3.4,
    packetLossPct: 0.1,
    downloadMbps: 215.2,
    uploadMbps: 58.6,
    totalDownloadedGB: 184.4,
    totalUploadedGB: 49.3,
    packetsDispatched: 9148200,
  },
  {
    id: 'usb-1',
    name: 'USB Tether',
    medium: 'usb',
    mediumDetail: 'USB-C RNDIS 5G Uplink',
    hardwareName: 'Remote NDIS Compatible USB Network Device',
    macAddress: '02:1A:4C:77:09:B4',
    ipAddress: '172.20.10.2',
    subnetMask: '255.255.255.240',
    gateway: '172.20.10.1',
    linkSpeedMbps: 480,
    enabled: true,
    status: 'connected',
    priority: 2,
    weight: 20,
    interfaceMetric: 15,
    mtu: 1500,
    rssEnabled: false,
    smbMultichannel: false,
    latencyMs: 18.2,
    packetLossPct: 0.2,
    downloadMbps: 92.4,
    uploadMbps: 26.8,
    totalDownloadedGB: 62.7,
    totalUploadedGB: 19.4,
    packetsDispatched: 3421880,
  },
  {
    id: 'bt-1',
    name: 'Bluetooth PAN',
    medium: 'bluetooth',
    mediumDetail: 'Bluetooth 5.3 PAN · 84% signal',
    hardwareName: 'Bluetooth Device (Personal Area Network)',
    macAddress: '60:F2:62:8E:11:C9',
    ipAddress: '192.168.44.12',
    subnetMask: '255.255.255.0',
    gateway: '192.168.44.1',
    linkSpeedMbps: 24,
    signalStrengthPct: 84,
    enabled: true,
    status: 'connected',
    priority: 3,
    weight: 10,
    interfaceMetric: 25,
    mtu: 1500,
    rssEnabled: false,
    smbMultichannel: false,
    latencyMs: 28.5,
    packetLossPct: 0.4,
    downloadMbps: 8.6,
    uploadMbps: 3.1,
    totalDownloadedGB: 4.8,
    totalUploadedGB: 1.9,
    packetsDispatched: 294120,
  },
];

export const INITIAL_RULES: ConnectionRule[] = [
  {
    id: 'rule-1',
    name: 'Browser Multi-Stream Acceleration',
    processName: 'chrome.exe',
    portRange: '80, 443',
    protocol: 'TCP',
    action: 'bond-all',
    priority: 'Normal',
    enabled: true,
    matchedFlows: 148,
  },
  {
    id: 'rule-2',
    name: 'LAN / NAS File Transfers',
    processName: 'System (SMB)',
    portRange: '445',
    protocol: 'SMB',
    action: 'smb-multichannel',
    priority: 'High',
    enabled: true,
    matchedFlows: 32,
  },
  {
    id: 'rule-3',
    name: 'Download Manager Striping (All Media)',
    processName: 'aria2c.exe',
    portRange: '1-65535',
    protocol: 'TCP/UDP',
    action: 'bond-all',
    priority: 'High',
    enabled: true,
    matchedFlows: 64,
  },
  {
    id: 'rule-4',
    name: 'Low-Latency Competitive Gaming',
    processName: 'valorant-win64.exe',
    portRange: '7000-8000',
    protocol: 'UDP',
    action: 'pin-lowest-latency',
    priority: 'High',
    enabled: true,
    matchedFlows: 12,
  },
  {
    id: 'rule-5',
    name: 'Live Broadcast Redundancy',
    processName: 'obs64.exe',
    portRange: '1935, 9000',
    protocol: 'TCP/UDP',
    action: 'bond-upload-priority',
    priority: 'High',
    enabled: true,
    matchedFlows: 6,
  },
];

export const INITIAL_USAGE_HISTORY: UsageLogPeriod[] = [
  {
    id: 'day-1',
    dateLabel: 'Dec 07',
    granularity: 'daily',
    totalDownloadGB: 112.4,
    totalUploadGB: 31.2,
    peakCombinedMbps: 2480,
    avgLatencyMs: 2.1,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 57.2, 'eth-2': 53.3, 'wifi-1': 24.1, 'usb-1': 8.2, 'bt-1': 0.8 },
  },
  {
    id: 'day-2',
    dateLabel: 'Dec 08',
    granularity: 'daily',
    totalDownloadGB: 174.8,
    totalUploadGB: 48.5,
    peakCombinedMbps: 2810,
    avgLatencyMs: 2.0,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 93.4, 'eth-2': 88.9, 'wifi-1': 29.4, 'usb-1': 10.6, 'bt-1': 1.0 },
  },
  {
    id: 'day-3',
    dateLabel: 'Dec 09',
    granularity: 'daily',
    totalDownloadGB: 146.2,
    totalUploadGB: 52.6,
    peakCombinedMbps: 2695,
    avgLatencyMs: 2.4,
    failoverEvents: 1,
    perAdapterGB: { 'eth-1': 86.0, 'eth-2': 76.8, 'wifi-1': 25.1, 'usb-1': 9.8, 'bt-1': 1.1 },
  },
  {
    id: 'day-4',
    dateLabel: 'Dec 10',
    granularity: 'daily',
    totalDownloadGB: 121.6,
    totalUploadGB: 35.4,
    peakCombinedMbps: 2410,
    avgLatencyMs: 2.1,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 63.1, 'eth-2': 60.9, 'wifi-1': 22.8, 'usb-1': 9.3, 'bt-1': 0.9 },
  },
  {
    id: 'day-5',
    dateLabel: 'Dec 11',
    granularity: 'daily',
    totalDownloadGB: 208.5,
    totalUploadGB: 61.2,
    peakCombinedMbps: 3045,
    avgLatencyMs: 1.9,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 110.8, 'eth-2': 104.9, 'wifi-1': 38.4, 'usb-1': 14.5, 'bt-1': 1.1 },
  },
  {
    id: 'day-6',
    dateLabel: 'Dec 12',
    granularity: 'daily',
    totalDownloadGB: 162.3,
    totalUploadGB: 44.8,
    peakCombinedMbps: 2890,
    avgLatencyMs: 2.2,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 85.4, 'eth-2': 80.7, 'wifi-1': 28.9, 'usb-1': 11.2, 'bt-1': 0.9 },
  },
  {
    id: 'day-7',
    dateLabel: 'Dec 13',
    granularity: 'daily',
    totalDownloadGB: 104.9,
    totalUploadGB: 24.5,
    peakCombinedMbps: 2960,
    avgLatencyMs: 2.0,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 49.5, 'eth-2': 46.9, 'wifi-1': 23.2, 'usb-1': 8.9, 'bt-1': 0.9 },
  },
  {
    id: 'hr-1',
    dateLabel: '16:00',
    granularity: 'hourly',
    totalDownloadGB: 16.4,
    totalUploadGB: 3.8,
    peakCombinedMbps: 2340,
    avgLatencyMs: 2.1,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 7.3, 'eth-2': 6.9, 'wifi-1': 4.1, 'usb-1': 1.7, 'bt-1': 0.2 },
  },
  {
    id: 'hr-2',
    dateLabel: '17:00',
    granularity: 'hourly',
    totalDownloadGB: 24.2,
    totalUploadGB: 5.4,
    peakCombinedMbps: 2960,
    avgLatencyMs: 2.0,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 11.5, 'eth-2': 10.8, 'wifi-1': 5.2, 'usb-1': 1.9, 'bt-1': 0.2 },
  },
  {
    id: 'hr-3',
    dateLabel: '18:00',
    granularity: 'hourly',
    totalDownloadGB: 13.6,
    totalUploadGB: 4.1,
    peakCombinedMbps: 2110,
    avgLatencyMs: 2.1,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 6.7, 'eth-2': 6.3, 'wifi-1': 3.2, 'usb-1': 1.3, 'bt-1': 0.2 },
  },
  {
    id: 'hr-4',
    dateLabel: '19:00',
    granularity: 'hourly',
    totalDownloadGB: 19.8,
    totalUploadGB: 3.9,
    peakCombinedMbps: 2685,
    avgLatencyMs: 1.9,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 9.1, 'eth-2': 8.6, 'wifi-1': 4.2, 'usb-1': 1.6, 'bt-1': 0.2 },
  },
  {
    id: 'hr-5',
    dateLabel: '20:00',
    granularity: 'hourly',
    totalDownloadGB: 20.1,
    totalUploadGB: 4.2,
    peakCombinedMbps: 2840,
    avgLatencyMs: 2.0,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 9.4, 'eth-2': 8.9, 'wifi-1': 4.3, 'usb-1': 1.5, 'bt-1': 0.2 },
  },
  {
    id: 'hr-6',
    dateLabel: '21:00',
    granularity: 'hourly',
    totalDownloadGB: 10.8,
    totalUploadGB: 3.1,
    peakCombinedMbps: 2510,
    avgLatencyMs: 2.0,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 5.6, 'eth-2': 5.3, 'wifi-1': 2.0, 'usb-1': 0.9, 'bt-1': 0.1 },
  },
];

export const INITIAL_EVENT_LOGS: NetworkEventLog[] = [
  {
    id: 'evt-1',
    timestamp: '21:24:12',
    severity: 'info',
    category: 'Service',
    adapterName: 'EtherBondService',
    message: 'Windows boot service v1.01.00 initialized under NT AUTHORITY\\SYSTEM. Named Pipe IPC ready.',
  },
  {
    id: 'evt-2',
    timestamp: '21:24:13',
    severity: 'info',
    category: 'Same-Router',
    adapterName: 'Ethernet 1 + Ethernet 2 + Wi-Fi 6E',
    message: 'Shared router gateway 192.168.1.1 detected across 3 adapters (2 Ethernet + 1 Wi-Fi 6E). Applied equal metric (10) and per-IP source socket binding.',
  },
  {
    id: 'evt-3',
    timestamp: '21:24:14',
    severity: 'info',
    category: 'Bonding',
    adapterName: 'All-Media Bond Pool',
    message: 'Combined 5 active interfaces (2 Ethernet, 1 Wi-Fi, 1 USB Tether, 1 Bluetooth PAN). Aggregate link capacity: 3.70 Gbps.',
  },
  {
    id: 'evt-4',
    timestamp: '21:25:01',
    severity: 'info',
    category: 'Routing',
    adapterName: 'System (SMB)',
    message: 'SMB Multichannel confirmed active on 2 RSS-capable Ethernet adapters while WAN flows stripe across all 4 network media.',
  },
];

export interface WorkloadTarget {
  downMbps: number;
  upMbps: number;
  label: string;
}

export const WORKLOAD_TARGETS: Record<WorkloadProfile, WorkloadTarget> = {
  idle: { downMbps: 34, upMbps: 10, label: 'Idle Background' },
  browsing: { downMbps: 680, upMbps: 140, label: 'Web & 4K Streaming' },
  'multistream-download': { downMbps: 2780, upMbps: 210, label: 'Multi-Stream Download (All Links)' },
  'nas-smb-transfer': { downMbps: 2540, upMbps: 1960, label: 'NAS + Multi-Link Transfer' },
  'livestream-upload': { downMbps: 280, upMbps: 2150, label: 'All-Media Cloud Backup' },
};

export function isAdapterEligible(
  nic: EthernetAdapter,
  enabledMedia?: Record<ConnectionMedium, boolean>
): boolean {
  if (!nic.enabled || nic.status !== 'connected') return false;
  if (enabledMedia && enabledMedia[nic.medium] === false) return false;
  return true;
}

/**
 * Checks whether two or more active adapters share the same upstream router gateway,
 * and computes per-medium active counts across Ethernet, Wi-Fi, USB, and Bluetooth.
 */
export function detectSameRouterTopology(
  adapters: EthernetAdapter[],
  enabledMedia?: Record<ConnectionMedium, boolean>
): {
  isSameRouter: boolean;
  sharedGateway: string | null;
  sharedGatewayCount: number;
  bondedCount: number;
  totalLinkCapacityMbps: number;
  mediaCounts: Record<ConnectionMedium, number>;
} {
  const active = adapters.filter((a) => isAdapterEligible(a, enabledMedia));
  const gatewayCounts = new Map<string, number>();
  const mediaCounts: Record<ConnectionMedium, number> = {
    ethernet: 0,
    wifi: 0,
    usb: 0,
    bluetooth: 0,
  };

  for (const nic of active) {
    gatewayCounts.set(nic.gateway, (gatewayCounts.get(nic.gateway) ?? 0) + 1);
    mediaCounts[nic.medium] = (mediaCounts[nic.medium] ?? 0) + 1;
  }

  let sharedGateway: string | null = null;
  let sharedGatewayCount = 0;
  for (const [gw, count] of gatewayCounts.entries()) {
    if (count >= 2 && count > sharedGatewayCount) {
      sharedGateway = gw;
      sharedGatewayCount = count;
    }
  }

  const totalLinkCapacityMbps = active.reduce((sum, nic) => sum + nic.linkSpeedMbps, 0);

  return {
    isSameRouter: sharedGateway !== null,
    sharedGateway,
    sharedGatewayCount,
    bondedCount: active.length,
    totalLinkCapacityMbps,
    mediaCounts,
  };
}

/**
 * Computes effective share (0..1) for each active network adapter (Ethernet, Wi-Fi, USB, Bluetooth)
 * based on bonding mode, priority tier, weight, link speed ceiling, and live latency.
 */
export function computeTrafficShares(
  adapters: EthernetAdapter[],
  mode: BondingMode,
  enabledMedia?: Record<ConnectionMedium, boolean>
): Record<string, number> {
  const shares: Record<string, number> = {};
  for (const a of adapters) {
    shares[a.id] = 0;
  }

  const eligible = adapters.filter((a) => isAdapterEligible(a, enabledMedia));
  if (eligible.length === 0) {
    return shares;
  }

  if (mode === 'active-passive-failover') {
    const sorted = [...eligible].sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      if (b.linkSpeedMbps !== a.linkSpeedMbps) return b.linkSpeedMbps - a.linkSpeedMbps;
      return a.latencyMs - b.latencyMs;
    });
    shares[sorted[0].id] = 1;
    return shares;
  }

  const priorityFactor = (p: AdapterPriority): number => {
    switch (p) {
      case 1:
        return 1.0;
      case 2:
        return 0.72;
      case 3:
        return 0.45;
      case 4:
        return 0.25;
    }
  };

  const scores = eligible.map((nic) => {
    const baseWeight = Math.max(1, nic.weight);
    const pFactor = priorityFactor(nic.priority);
    const effCapacity = nic.linkSpeedMbps * MEDIUM_EFFICIENCY[nic.medium];

    if (mode === 'weighted-least-loaded') {
      const latencyPenalty = 1 / Math.max(0.5, nic.latencyMs);
      return baseWeight * pFactor * effCapacity * latencyPenalty;
    }

    if (mode === 'switch-independent-team' || mode === 'relay-packet-striping') {
      return baseWeight * pFactor * effCapacity;
    }

    // Default: same-router-multipath / all-media multi-path striping
    return baseWeight * pFactor * Math.max(0.05, effCapacity / 1000);
  });

  const totalScore = scores.reduce((sum, s) => sum + s, 0);
  if (totalScore <= 0) {
    const equal = 1 / eligible.length;
    for (const nic of eligible) shares[nic.id] = equal;
    return shares;
  }

  eligible.forEach((nic, idx) => {
    shares[nic.id] = scores[idx] / totalScore;
  });

  return shares;
}

/**
 * Distributes demanded upload & download throughput across ALL active interfaces
 * (Ethernet, Wi-Fi, USB, Bluetooth), respecting per-medium payload efficiency ceilings
 * and spilling excess load onto remaining active links when higher-priority links saturate.
 */
export function distributeTraffic(
  adapters: EthernetAdapter[],
  mode: BondingMode,
  demandDownMbps: number,
  demandUpMbps: number,
  serviceRunning: boolean,
  jitterSeed = 0,
  enabledMedia?: Record<ConnectionMedium, boolean>
): {
  updatedAdapters: EthernetAdapter[];
  combinedDownMbps: number;
  combinedUpMbps: number;
} {
  const eligible = adapters.filter((a) => isAdapterEligible(a, enabledMedia));

  if (!serviceRunning) {
    // When service is stopped, Windows falls back to a single lowest-metric NIC only
    const primary = [...eligible].sort((a, b) => a.interfaceMetric - b.interfaceMetric)[0];

    const updatedAdapters = adapters.map((nic) => {
      if (!primary || nic.id !== primary.id) {
        return { ...nic, downloadMbps: 0, uploadMbps: 0 };
      }
      const maxPayload = nic.linkSpeedMbps * MEDIUM_EFFICIENCY[nic.medium];
      const down = Math.min(demandDownMbps, maxPayload);
      const up = Math.min(demandUpMbps, maxPayload);
      return {
        ...nic,
        downloadMbps: Number(down.toFixed(1)),
        uploadMbps: Number(up.toFixed(1)),
      };
    });

    const combinedDownMbps = Number(
      updatedAdapters.reduce((sum, a) => sum + a.downloadMbps, 0).toFixed(1)
    );
    const combinedUpMbps = Number(
      updatedAdapters.reduce((sum, a) => sum + a.uploadMbps, 0).toFixed(1)
    );

    return { updatedAdapters, combinedDownMbps, combinedUpMbps };
  }

  const shares = computeTrafficShares(adapters, mode, enabledMedia);
  const activeIds = eligible.map((a) => a.id);

  const allocateDirection = (demand: number): Record<string, number> => {
    const result: Record<string, number> = {};
    for (const a of adapters) result[a.id] = 0;
    if (activeIds.length === 0 || demand <= 0) return result;

    let remaining = demand;
    const capacities: Record<string, number> = {};
    for (const a of adapters) {
      capacities[a.id] = isAdapterEligible(a, enabledMedia)
        ? a.linkSpeedMbps * MEDIUM_EFFICIENCY[a.medium]
        : 0;
    }

    // Multi-pass water-filling allocation so excess demand spills across all active media
    let pool = [...activeIds];
    for (let pass = 0; pass < 4 && remaining > 0.1 && pool.length > 0; pass++) {
      const poolShareSum = pool.reduce((s, id) => s + (shares[id] ?? 0), 0);
      if (poolShareSum <= 0) break;

      const nextPool: string[] = [];
      let consumedThisPass = 0;

      for (const id of pool) {
        const shareRatio = (shares[id] ?? 0) / poolShareSum;
        const proposed = remaining * shareRatio;
        const headroom = Math.max(0, capacities[id] - result[id]);
        const granted = Math.min(proposed, headroom);
        result[id] += granted;
        consumedThisPass += granted;
        if (capacities[id] - result[id] > 0.5) {
          nextPool.push(id);
        }
      }

      remaining -= consumedThisPass;
      pool = nextPool;
      if (consumedThisPass < 0.05) break;
    }

    return result;
  };

  const jitterFactor = (index: number) => {
    if (jitterSeed === 0) return 1;
    const wave = Math.sin(jitterSeed * 0.73 + index * 1.91);
    return 1 + wave * 0.035;
  };

  const downAlloc = allocateDirection(demandDownMbps);
  const upAlloc = allocateDirection(demandUpMbps);

  const baseLatencyForMedium: Record<ConnectionMedium, number> = {
    ethernet: 1.2,
    wifi: 3.1,
    usb: 16.5,
    bluetooth: 26.0,
  };

  const updatedAdapters = adapters.map((nic, idx) => {
    const isOnline = isAdapterEligible(nic, enabledMedia);
    if (!isOnline) {
      return {
        ...nic,
        downloadMbps: 0,
        uploadMbps: 0,
        latencyMs: 0,
      };
    }

    const maxPayload = nic.linkSpeedMbps * MEDIUM_EFFICIENCY[nic.medium];
    const rawDown = Math.min(maxPayload, Math.max(0, (downAlloc[nic.id] ?? 0) * jitterFactor(idx)));
    const rawUp = Math.min(maxPayload, Math.max(0, (upAlloc[nic.id] ?? 0) * jitterFactor(idx + 3)));

    const downMbps = Number(rawDown.toFixed(1));
    const upMbps = Number(rawUp.toFixed(1));

    const deltaDownGB = downMbps / 8 / 1024;
    const deltaUpGB = upMbps / 8 / 1024;
    const packetsAdded = Math.round(((downMbps + upMbps) * 125000) / 1460);

    const loadRatio = (downMbps + upMbps) / Math.max(1, nic.linkSpeedMbps * 2);
    const simulatedLatency = Number(
      (
        baseLatencyForMedium[nic.medium] +
        idx * 0.2 +
        loadRatio * 1.6 +
        Math.abs(Math.sin(jitterSeed + idx)) * 0.4
      ).toFixed(1)
    );

    return {
      ...nic,
      downloadMbps: downMbps,
      uploadMbps: upMbps,
      latencyMs: simulatedLatency,
      totalDownloadedGB: Number((nic.totalDownloadedGB + deltaDownGB).toFixed(4)),
      totalUploadedGB: Number((nic.totalUploadedGB + deltaUpGB).toFixed(4)),
      packetsDispatched: nic.packetsDispatched + packetsAdded,
    };
  });

  const combinedDownMbps = Number(
    updatedAdapters.reduce((sum, a) => sum + a.downloadMbps, 0).toFixed(1)
  );
  const combinedUpMbps = Number(
    updatedAdapters.reduce((sum, a) => sum + a.uploadMbps, 0).toFixed(1)
  );

  return {
    updatedAdapters,
    combinedDownMbps,
    combinedUpMbps,
  };
}

/**
 * Formats speed cleanly in either Mbps or MB/s (or Gbps/GB/s if >= 1000).
 */
export function formatSpeed(mbps: number, unit: SpeedUnit): { value: string; unitLabel: string } {
  const safe = Math.max(0, Number.isFinite(mbps) ? mbps : 0);
  if (unit === 'MB/s') {
    const mbs = safe / 8;
    if (mbs >= 1000) {
      return { value: (mbs / 1000).toFixed(2), unitLabel: 'GB/s' };
    }
    return { value: mbs.toFixed(1), unitLabel: 'MB/s' };
  }

  if (safe >= 1000) {
    return { value: (safe / 1000).toFixed(2), unitLabel: 'Gbps' };
  }
  return { value: safe.toFixed(1), unitLabel: 'Mbps' };
}

/**
 * Generates initial 36 samples for the real-time rolling chart.
 */
export function generateSeedHistory(
  adapters: EthernetAdapter[],
  mode: BondingMode,
  enabledMedia?: Record<ConnectionMedium, boolean>
): ThroughputSample[] {
  const samples: ThroughputSample[] = [];
  const now = Date.now();
  for (let i = 35; i >= 0; i--) {
    const ts = now - i * 1000;
    const wave = Math.sin(i * 0.35) * 110 + Math.cos(i * 0.17) * 60;
    const demandDown = Math.max(240, 890 + wave);
    const demandUp = Math.max(60, 240 + wave * 0.3);
    const { updatedAdapters, combinedDownMbps, combinedUpMbps } = distributeTraffic(
      adapters,
      mode,
      demandDown,
      demandUp,
      true,
      i + 1,
      enabledMedia
    );
    const perAdapterDown: Record<string, number> = {};
    const perAdapterUp: Record<string, number> = {};
    for (const nic of updatedAdapters) {
      perAdapterDown[nic.id] = nic.downloadMbps;
      perAdapterUp[nic.id] = nic.uploadMbps;
    }
    const d = new Date(ts);
    const label = `${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    samples.push({
      timestamp: ts,
      label,
      combinedDownMbps,
      combinedUpMbps,
      perAdapterDown,
      perAdapterUp,
      activeAdapters: updatedAdapters.filter((a) => isAdapterEligible(a, enabledMedia)).length,
    });
  }
  return samples;
}

/**
 * Exclusive accordion state toggle for the "What's New" menu.
 */
export function toggleExclusiveAccordion(
  currentOpenVersion: string | null,
  clickedVersion: string
): string | null {
  return currentOpenVersion === clickedVersion ? null : clickedVersion;
}

export function validateConnectionRuleInput(input: {
  name: string;
  processName: string;
  portRange: string;
}): string | null {
  if (!input.name.trim()) {
    return 'Rule name is required.';
  }
  if (!input.processName.trim()) {
    return 'Process executable name (e.g. steam.exe) is required.';
  }
  if (!input.portRange.trim()) {
    return 'Port or port range (e.g. 443 or 7000-8000) is required.';
  }
  const portPattern = /^(\d{1,5}(-\d{1,5})?)(\s*,\s*\d{1,5}(-\d{1,5})?)*$/;
  if (!portPattern.test(input.portRange.trim())) {
    return 'Port range must be numbers or ranges like 443, 8080, or 7000-8000.';
  }
  return null;
}

export function usageLogsToCsv(logs: UsageLogPeriod[]): string {
  const header = 'Period,Granularity,Download (GB),Upload (GB),Total (GB),Peak Combined (Mbps),Avg Latency (ms),Failover Events';
  const rows = logs.map((l) =>
    [
      l.dateLabel,
      l.granularity,
      l.totalDownloadGB.toFixed(2),
      l.totalUploadGB.toFixed(2),
      (l.totalDownloadGB + l.totalUploadGB).toFixed(2),
      l.peakCombinedMbps.toFixed(0),
      l.avgLatencyMs.toFixed(1),
      l.failoverEvents,
    ].join(',')
  );
  return [header, ...rows].join('\n');
}
