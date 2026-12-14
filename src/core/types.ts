export type BondingMode =
  | 'same-router-multipath'
  | 'weighted-least-loaded'
  | 'switch-independent-team'
  | 'active-passive-failover'
  | 'relay-packet-striping';

export type ConnectionMedium = 'ethernet' | 'wifi' | 'usb' | 'bluetooth';

export type AdapterStatus = 'connected' | 'degraded' | 'disconnected' | 'standby';
export type AdapterPriority = 1 | 2 | 3 | 4;

export interface EthernetAdapter {
  id: string;
  name: string;
  medium: ConnectionMedium;
  mediumDetail: string;
  hardwareName: string;
  macAddress: string;
  ipAddress: string;
  subnetMask: string;
  gateway: string;
  linkSpeedMbps: number;
  signalStrengthPct?: number;
  enabled: boolean;
  status: AdapterStatus;
  priority: AdapterPriority;
  weight: number; // 1 - 100
  interfaceMetric: number;
  mtu: number;
  rssEnabled: boolean;
  smbMultichannel: boolean;
  latencyMs: number;
  packetLossPct: number;
  downloadMbps: number;
  uploadMbps: number;
  totalDownloadedGB: number;
  totalUploadedGB: number;
  packetsDispatched: number;
}

export type NetworkAdapter = EthernetAdapter;

export type RuleAction =
  | 'bond-all'
  | 'bond-upload-priority'
  | 'pin-lowest-latency'
  | 'pin-adapter'
  | 'smb-multichannel'
  | 'failover-only';

export type RuleProtocol = 'TCP/UDP' | 'TCP' | 'UDP' | 'SMB';

export interface ConnectionRule {
  id: string;
  name: string;
  processName: string;
  portRange: string;
  protocol: RuleProtocol;
  action: RuleAction;
  targetAdapterId?: string;
  priority: 'High' | 'Normal' | 'Low';
  enabled: boolean;
  matchedFlows: number;
}

export interface ThroughputSample {
  timestamp: number;
  label: string;
  combinedDownMbps: number;
  combinedUpMbps: number;
  perAdapterDown: Record<string, number>;
  perAdapterUp: Record<string, number>;
  activeAdapters: number;
}

export interface UsageLogPeriod {
  id: string;
  dateLabel: string;
  granularity: 'hourly' | 'daily';
  totalDownloadGB: number;
  totalUploadGB: number;
  peakCombinedMbps: number;
  avgLatencyMs: number;
  failoverEvents: number;
  perAdapterGB: Record<string, number>;
}

export interface NetworkEventLog {
  id: string;
  timestamp: string;
  severity: 'info' | 'warning' | 'error' | 'recovery';
  category: 'Bonding' | 'Failover' | 'Service' | 'Routing' | 'Same-Router';
  adapterName: string;
  message: string;
}

export type WorkloadProfile =
  | 'idle'
  | 'browsing'
  | 'multistream-download'
  | 'nas-smb-transfer'
  | 'livestream-upload';

export type ServiceState = 'Running' | 'Stopped' | 'Starting' | 'Stopping';

export type SpeedUnit = 'Mbps' | 'MB/s';
export type TrayIconStyle = 'dual-bars' | 'numeric' | 'ring-gauge';

export interface AppSettings {
  speedUnit: SpeedUnit;
  trayIconStyle: TrayIconStyle;
  pollingIntervalMs: 250 | 500 | 1000;
  startServiceAtBoot: boolean;
  startTrayAtLogin: boolean;
  startMinimizedToTray: boolean;
  autoFailoverEnabled: boolean;
  failoverThresholdMs: number;
  packetLossFailoverPct: number;
  sameRouterArpIsolation: boolean;
  equalizeInterfaceMetrics: boolean;
  enableSmbMultichannel: boolean;
  enabledMedia: Record<ConnectionMedium, boolean>;
  localProxyPort: number;
  relayEndpoint: string;
  theme: 'dark' | 'light';
}

export interface ReleaseNote {
  version: string;
  date: string;
  title: string;
  isCurrent?: boolean;
  highlights: string[];
}

export type NavSection =
  | 'overview'
  | 'adapters'
  | 'rules'
  | 'logs'
  | 'service'
  | 'settings';
