import type {
  AdapterPriority,
  AppSettings,
  BondingMode,
  ConnectionRule,
  EthernetAdapter,
  NetworkEventLog,
  ReleaseNote,
  SpeedUnit,
  ThroughputSample,
  UsageLogPeriod,
  WorkloadProfile,
} from './types';

export const APP_VERSION = '1.00.00';
export const APP_CREATOR = 'FourgeAI LABS';
export const CREATOR_GITHUB_URL = 'https://github.com/fourgeailabs';

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    version: '1.00.00',
    date: 'December 2026',
    title: 'Initial Release — Windows Multi-Ethernet Bonding Suite',
    isCurrent: true,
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
  localProxyPort: 10808,
  relayEndpoint: 'udp://relay.example.net:51820',
  theme: 'dark',
};

export const INITIAL_ADAPTERS: EthernetAdapter[] = [
  {
    id: 'eth-1',
    name: 'Ethernet 1',
    hardwareName: 'Intel(R) Ethernet Controller I225-V #1',
    macAddress: 'D8:5E:D3:4A:19:02',
    ipAddress: '192.168.1.104',
    subnetMask: '255.255.255.0',
    gateway: '192.168.1.1',
    linkSpeedMbps: 1000,
    enabled: true,
    status: 'connected',
    priority: 1,
    weight: 50,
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
    hardwareName: 'Realtek PCIe 2.5GbE Family Controller',
    macAddress: '74:56:3C:8B:62:E1',
    ipAddress: '192.168.1.105',
    subnetMask: '255.255.255.0',
    gateway: '192.168.1.1',
    linkSpeedMbps: 1000,
    enabled: true,
    status: 'connected',
    priority: 1,
    weight: 50,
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
    name: 'Download Manager Striping',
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
    totalDownloadGB: 86.4,
    totalUploadGB: 24.1,
    peakCombinedMbps: 1742,
    avgLatencyMs: 1.6,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 57.2, 'eth-2': 53.3 },
  },
  {
    id: 'day-2',
    dateLabel: 'Dec 08',
    granularity: 'daily',
    totalDownloadGB: 142.8,
    totalUploadGB: 39.5,
    peakCombinedMbps: 1865,
    avgLatencyMs: 1.5,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 93.4, 'eth-2': 88.9 },
  },
  {
    id: 'day-3',
    dateLabel: 'Dec 09',
    granularity: 'daily',
    totalDownloadGB: 118.2,
    totalUploadGB: 44.6,
    peakCombinedMbps: 1810,
    avgLatencyMs: 1.8,
    failoverEvents: 1,
    perAdapterGB: { 'eth-1': 86.0, 'eth-2': 76.8 },
  },
  {
    id: 'day-4',
    dateLabel: 'Dec 10',
    granularity: 'daily',
    totalDownloadGB: 95.6,
    totalUploadGB: 28.4,
    peakCombinedMbps: 1690,
    avgLatencyMs: 1.5,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 63.1, 'eth-2': 60.9 },
  },
  {
    id: 'day-5',
    dateLabel: 'Dec 11',
    granularity: 'daily',
    totalDownloadGB: 164.5,
    totalUploadGB: 51.2,
    peakCombinedMbps: 1912,
    avgLatencyMs: 1.4,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 110.8, 'eth-2': 104.9 },
  },
  {
    id: 'day-6',
    dateLabel: 'Dec 12',
    granularity: 'daily',
    totalDownloadGB: 129.3,
    totalUploadGB: 36.8,
    peakCombinedMbps: 1844,
    avgLatencyMs: 1.6,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 85.4, 'eth-2': 80.7 },
  },
  {
    id: 'day-7',
    dateLabel: 'Dec 13',
    granularity: 'daily',
    totalDownloadGB: 77.9,
    totalUploadGB: 18.5,
    peakCombinedMbps: 1894,
    avgLatencyMs: 1.5,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 49.5, 'eth-2': 46.9 },
  },
  {
    id: 'hr-1',
    dateLabel: '16:00',
    granularity: 'hourly',
    totalDownloadGB: 11.4,
    totalUploadGB: 2.8,
    peakCombinedMbps: 1612,
    avgLatencyMs: 1.6,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 7.3, 'eth-2': 6.9 },
  },
  {
    id: 'hr-2',
    dateLabel: '17:00',
    granularity: 'hourly',
    totalDownloadGB: 18.2,
    totalUploadGB: 4.1,
    peakCombinedMbps: 1894,
    avgLatencyMs: 1.5,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 11.5, 'eth-2': 10.8 },
  },
  {
    id: 'hr-3',
    dateLabel: '18:00',
    granularity: 'hourly',
    totalDownloadGB: 9.6,
    totalUploadGB: 3.4,
    peakCombinedMbps: 1420,
    avgLatencyMs: 1.5,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 6.7, 'eth-2': 6.3 },
  },
  {
    id: 'hr-4',
    dateLabel: '19:00',
    granularity: 'hourly',
    totalDownloadGB: 14.8,
    totalUploadGB: 2.9,
    peakCombinedMbps: 1755,
    avgLatencyMs: 1.4,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 9.1, 'eth-2': 8.6 },
  },
  {
    id: 'hr-5',
    dateLabel: '20:00',
    granularity: 'hourly',
    totalDownloadGB: 15.1,
    totalUploadGB: 3.2,
    peakCombinedMbps: 1830,
    avgLatencyMs: 1.5,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 9.4, 'eth-2': 8.9 },
  },
  {
    id: 'hr-6',
    dateLabel: '21:00',
    granularity: 'hourly',
    totalDownloadGB: 8.8,
    totalUploadGB: 2.1,
    peakCombinedMbps: 1688,
    avgLatencyMs: 1.5,
    failoverEvents: 0,
    perAdapterGB: { 'eth-1': 5.6, 'eth-2': 5.3 },
  },
];

export const INITIAL_EVENT_LOGS: NetworkEventLog[] = [
  {
    id: 'evt-1',
    timestamp: '21:24:12',
    severity: 'info',
    category: 'Service',
    adapterName: 'EtherBondService',
    message: 'Windows boot service initialized under NT AUTHORITY\\SYSTEM. Named Pipe IPC ready.',
  },
  {
    id: 'evt-2',
    timestamp: '21:24:13',
    severity: 'info',
    category: 'Same-Router',
    adapterName: 'Ethernet 1 + Ethernet 2',
    message: 'Shared gateway 192.168.1.1 detected across 2 physical NICs. Applied equal metric (10) and per-IP source socket binding.',
  },
  {
    id: 'evt-3',
    timestamp: '21:24:14',
    severity: 'info',
    category: 'Bonding',
    adapterName: 'Bond Pool',
    message: 'Same-Router Multi-Path Flow Striping active. Aggregate link capacity: 2,000 Mbps.',
  },
  {
    id: 'evt-4',
    timestamp: '21:25:01',
    severity: 'info',
    category: 'Routing',
    adapterName: 'System (SMB)',
    message: 'SMB Multichannel confirmed active on 2 RSS-capable Ethernet adapters.',
  },
];

export interface WorkloadTarget {
  downMbps: number;
  upMbps: number;
  label: string;
}

export const WORKLOAD_TARGETS: Record<WorkloadProfile, WorkloadTarget> = {
  idle: { downMbps: 28, upMbps: 8, label: 'Idle Background' },
  browsing: { downMbps: 420, upMbps: 85, label: 'Web & 4K Streaming' },
  'multistream-download': { downMbps: 1780, upMbps: 120, label: 'Multi-Stream Download (2x)' },
  'nas-smb-transfer': { downMbps: 1860, upMbps: 1640, label: 'NAS SMB Multichannel' },
  'livestream-upload': { downMbps: 210, upMbps: 1420, label: 'Multi-Link Cloud Backup' },
};

/**
 * Checks whether two or more active adapters share the same upstream router gateway.
 */
export function detectSameRouterTopology(adapters: EthernetAdapter[]): {
  isSameRouter: boolean;
  sharedGateway: string | null;
  bondedCount: number;
  totalLinkCapacityMbps: number;
} {
  const active = adapters.filter((a) => a.enabled && a.status === 'connected');
  const gatewayCounts = new Map<string, number>();

  for (const nic of active) {
    gatewayCounts.set(nic.gateway, (gatewayCounts.get(nic.gateway) ?? 0) + 1);
  }

  let sharedGateway: string | null = null;
  for (const [gw, count] of gatewayCounts.entries()) {
    if (count >= 2) {
      sharedGateway = gw;
      break;
    }
  }

  const totalLinkCapacityMbps = active.reduce((sum, nic) => sum + nic.linkSpeedMbps, 0);

  return {
    isSameRouter: sharedGateway !== null,
    sharedGateway,
    bondedCount: active.length,
    totalLinkCapacityMbps,
  };
}

/**
 * Computes effective share (0..1) for each Ethernet adapter based on bonding mode,
 * priority tier, weight, link speed ceiling, and live latency.
 */
export function computeTrafficShares(
  adapters: EthernetAdapter[],
  mode: BondingMode
): Record<string, number> {
  const shares: Record<string, number> = {};
  for (const a of adapters) {
    shares[a.id] = 0;
  }

  const eligible = adapters.filter((a) => a.enabled && a.status === 'connected');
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

  // Priority multiplier: Priority 1 gets highest preference, Priority 4 gets lowest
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

    if (mode === 'weighted-least-loaded') {
      const latencyPenalty = 1 / Math.max(0.5, nic.latencyMs);
      return baseWeight * pFactor * nic.linkSpeedMbps * latencyPenalty;
    }

    if (mode === 'switch-independent-team' || mode === 'relay-packet-striping') {
      return baseWeight * pFactor * nic.linkSpeedMbps;
    }

    // Default: same-router-multipath
    return baseWeight * pFactor * (nic.linkSpeedMbps / 1000);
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
 * Distributes demanded upload & download throughput across active Ethernet interfaces,
 * respecting per-NIC link speed ceilings (e.g. 940 Mbps TCP payload on 1GbE) and
 * spilling excess load onto remaining active adapters when one saturates.
 */
export function distributeTraffic(
  adapters: EthernetAdapter[],
  mode: BondingMode,
  demandDownMbps: number,
  demandUpMbps: number,
  serviceRunning: boolean,
  jitterSeed = 0
): {
  updatedAdapters: EthernetAdapter[];
  combinedDownMbps: number;
  combinedUpMbps: number;
} {
  if (!serviceRunning) {
    // When service is stopped, Windows falls back to a single lowest-metric NIC only
    const eligible = adapters.filter((a) => a.enabled && a.status === 'connected');
    const primary = [...eligible].sort((a, b) => a.interfaceMetric - b.interfaceMetric)[0];

    const updatedAdapters = adapters.map((nic) => {
      if (!primary || nic.id !== primary.id) {
        return { ...nic, downloadMbps: 0, uploadMbps: 0 };
      }
      const maxPayload = nic.linkSpeedMbps * 0.94;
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

  const shares = computeTrafficShares(adapters, mode);
  const activeIds = adapters
    .filter((a) => a.enabled && a.status === 'connected')
    .map((a) => a.id);

  // Allocate with spillover across non-saturated active links
  const allocateDirection = (demand: number): Record<string, number> => {
    const result: Record<string, number> = {};
    for (const a of adapters) result[a.id] = 0;
    if (activeIds.length === 0 || demand <= 0) return result;

    let remaining = demand;
    const capacities: Record<string, number> = {};
    for (const a of adapters) {
      // 94% realistic wire payload efficiency for Gigabit / 2.5GbE Ethernet
      capacities[a.id] = a.enabled && a.status === 'connected' ? a.linkSpeedMbps * 0.94 : 0;
    }

    // Two-pass water-filling allocation so excess demand spills to other bonded NICs
    let pool = [...activeIds];
    for (let pass = 0; pass < 3 && remaining > 0.1 && pool.length > 0; pass++) {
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
        if (capacities[id] - result[id] > 1) {
          nextPool.push(id);
        }
      }

      remaining -= consumedThisPass;
      pool = nextPool;
      if (consumedThisPass < 0.05) break;
    }

    return result;
  };

  // Deterministic subtle realistic jitter (+/- 3.5%)
  const jitterFactor = (index: number) => {
    if (jitterSeed === 0) return 1;
    const wave = Math.sin(jitterSeed * 0.73 + index * 1.91);
    return 1 + wave * 0.035;
  };

  const downAlloc = allocateDirection(demandDownMbps);
  const upAlloc = allocateDirection(demandUpMbps);

  const updatedAdapters = adapters.map((nic, idx) => {
    const isOnline = nic.enabled && nic.status === 'connected';
    if (!isOnline) {
      return {
        ...nic,
        downloadMbps: 0,
        uploadMbps: 0,
        latencyMs: 0,
      };
    }

    const maxPayload = nic.linkSpeedMbps * 0.94;
    const rawDown = Math.min(maxPayload, Math.max(0, (downAlloc[nic.id] ?? 0) * jitterFactor(idx)));
    const rawUp = Math.min(maxPayload, Math.max(0, (upAlloc[nic.id] ?? 0) * jitterFactor(idx + 3)));

    const downMbps = Number(rawDown.toFixed(1));
    const upMbps = Number(rawUp.toFixed(1));

    // Convert 1-second tick throughput into GB increment for running counters
    const deltaDownGB = (downMbps / 8) / 1024;
    const deltaUpGB = (upMbps / 8) / 1024;
    const packetsAdded = Math.round(((downMbps + upMbps) * 125000) / 1460);

    const loadRatio = (downMbps + upMbps) / Math.max(1, nic.linkSpeedMbps * 2);
    const simulatedLatency = Number(
      (1.2 + idx * 0.25 + loadRatio * 1.4 + Math.abs(Math.sin(jitterSeed + idx)) * 0.3).toFixed(1)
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
 * Generates initial 36 samples for the real-time rolling chart so the monitor
 * looks rich and grounded immediately on first paint.
 */
export function generateSeedHistory(adapters: EthernetAdapter[], mode: BondingMode): ThroughputSample[] {
  const samples: ThroughputSample[] = [];
  const now = Date.now();
  for (let i = 35; i >= 0; i--) {
    const ts = now - i * 1000;
    const wave = Math.sin(i * 0.35) * 85 + Math.cos(i * 0.17) * 45;
    const demandDown = Math.max(180, 660 + wave);
    const demandUp = Math.max(45, 195 + wave * 0.3);
    const { updatedAdapters, combinedDownMbps, combinedUpMbps } = distributeTraffic(
      adapters,
      mode,
      demandDown,
      demandUp,
      true,
      i + 1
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
      activeAdapters: updatedAdapters.filter((a) => a.enabled && a.status === 'connected').length,
    });
  }
  return samples;
}

/**
 * Exclusive accordion state toggle for the "What's New" menu.
 * Starts closed (null). Clicking an item opens it and closes any previously open item.
 * Clicking the currently open item closes it.
 */
export function toggleExclusiveAccordion(
  currentOpenVersion: string | null,
  clickedVersion: string
): string | null {
  return currentOpenVersion === clickedVersion ? null : clickedVersion;
}

/**
 * Validates a new connection rule input before adding it to the routing engine.
 */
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

/**
 * Exports historical network usage logs as RFC 4180 CSV text.
 */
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
