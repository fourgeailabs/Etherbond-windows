import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  Download,
  GitBranch,
  Menu,
  Network,
  Server,
  Settings,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  BondingMode,
  ConnectionMedium,
  ConnectionRule,
  EthernetAdapter,
  NavSection,
  NetworkEventLog,
  ServiceState,
  ThroughputSample,
  UsageLogPeriod,
  WorkloadProfile,
} from './core/types';
import {
  APP_CREATOR,
  APP_VERSION,
  CREATOR_GITHUB_URL,
  INITIAL_ADAPTERS,
  INITIAL_EVENT_LOGS,
  INITIAL_RULES,
  INITIAL_SETTINGS,
  INITIAL_USAGE_HISTORY,
  MEDIUM_LABELS,
  WORKLOAD_TARGETS,
  detectSameRouterTopology,
  distributeTraffic,
  formatSpeed,
  generateSeedHistory,
  isAdapterEligible,
} from './core/bondingEngine';
import { downloadWindowsBundleZip } from './core/windowsBundle';
import { OverviewView } from './components/OverviewView';
import { AdaptersView } from './components/AdaptersView';
import { RulesView } from './components/RulesView';
import { UsageLogsView } from './components/UsageLogsView';
import { ServiceExportView } from './components/ServiceExportView';
import { SettingsView } from './components/SettingsView';
import { TrayFlyout, TrayIconGraphic } from './components/TrayFlyout';

const STORAGE_KEY = 'etherbond_state_v1_01';

interface PersistedState {
  settings: AppSettings;
  bondingMode: BondingMode;
  adapters: EthernetAdapter[];
  rules: ConnectionRule[];
}

function loadPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        settings: INITIAL_SETTINGS,
        bondingMode: 'same-router-multipath',
        adapters: INITIAL_ADAPTERS,
        rules: INITIAL_RULES,
      };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      settings: {
        ...INITIAL_SETTINGS,
        ...(parsed.settings ?? {}),
        enabledMedia: {
          ...INITIAL_SETTINGS.enabledMedia,
          ...(parsed.settings?.enabledMedia ?? {}),
        },
      },
      bondingMode: parsed.bondingMode ?? 'same-router-multipath',
      adapters:
        Array.isArray(parsed.adapters) && parsed.adapters.length > 0
          ? parsed.adapters
          : INITIAL_ADAPTERS,
      rules: Array.isArray(parsed.rules) ? parsed.rules : INITIAL_RULES,
    };
  } catch {
    return {
      settings: INITIAL_SETTINGS,
      bondingMode: 'same-router-multipath',
      adapters: INITIAL_ADAPTERS,
      rules: INITIAL_RULES,
    };
  }
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Live Monitor', icon: Activity },
  { id: 'adapters', label: 'Adapters & Bonding', icon: Network },
  { id: 'rules', label: 'Connection Rules', icon: GitBranch },
  { id: 'logs', label: 'Usage Logs', icon: BarChart3 },
  { id: 'service', label: 'Service & Export', icon: Server },
  { id: 'settings', label: 'Settings & About', icon: Settings },
];

function nowTimeString(): string {
  const d = new Date();
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

export default function App() {
  const initial = useMemo(() => loadPersistedState(), []);

  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [trayFlyoutOpen, setTrayFlyoutOpen] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(initial.settings);
  const [bondingMode, setBondingMode] = useState<BondingMode>(initial.bondingMode);
  const [adapters, setAdapters] = useState<EthernetAdapter[]>(initial.adapters);
  const [rules, setRules] = useState<ConnectionRule[]>(initial.rules);
  const [serviceState, setServiceState] = useState<ServiceState>('Running');
  const [workload, setWorkload] = useState<WorkloadProfile>('browsing');
  const [usageHistory] = useState<UsageLogPeriod[]>(INITIAL_USAGE_HISTORY);
  const [eventLogs, setEventLogs] = useState<NetworkEventLog[]>(INITIAL_EVENT_LOGS);

  const [samples, setSamples] = useState<ThroughputSample[]>(() =>
    generateSeedHistory(initial.adapters, initial.bondingMode, initial.settings.enabledMedia)
  );

  const tickCounterRef = useRef(40);
  const adaptersRef = useRef(adapters);
  adaptersRef.current = adapters;

  const appendEvent = useCallback(
    (
      severity: NetworkEventLog['severity'],
      category: NetworkEventLog['category'],
      adapterName: string,
      message: string
    ) => {
      setEventLogs((prev) => [
        {
          id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: nowTimeString(),
          severity,
          category,
          adapterName,
          message,
        },
        ...prev.slice(0, 79),
      ]);
    },
    []
  );

  // Sync Tailwind v4 dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Persist user configuration changes to localStorage
  useEffect(() => {
    try {
      const payload: PersistedState = {
        settings,
        bondingMode,
        adapters,
        rules,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings, bondingMode, adapters, rules]);

  const [liveServiceConnected, setLiveServiceConnected] = useState(false);

  // Detect when the dashboard is being served by the installed native Windows EtherBondService
  useEffect(() => {
    if (!import.meta.env.PROD) return;
    let cancelled = false;
    const probeLocalService = async () => {
      try {
        const res = await fetch('/api/health', {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) return;
        const data = (await res.json()) as { service?: string };
        if (!cancelled && data?.service === 'EtherBondService') {
          setLiveServiceConnected(true);
        }
      } catch {
        // Standalone web preview mode — continue with interactive simulation
      }
    };
    void probeLocalService();
    return () => {
      cancelled = true;
    };
  }, []);

  // Real-time traffic distribution telemetry tick (live Windows Service API or interactive simulator)
  useEffect(() => {
    interface ServiceAdapterDto {
      id?: string;
      Id?: string;
      name?: string;
      Name?: string;
      medium?: string | number;
      Medium?: string | number;
      description?: string;
      Description?: string;
      ipAddress?: string;
      IpAddress?: string;
      gateway?: string;
      Gateway?: string;
      linkSpeedMbps?: number;
      LinkSpeedMbps?: number;
      isUp?: boolean;
      IsUp?: boolean;
      priority?: number;
      Priority?: number;
      weight?: number;
      Weight?: number;
      downloadMbps?: number;
      DownloadMbps?: number;
      uploadMbps?: number;
      UploadMbps?: number;
      latencyMs?: number;
      LatencyMs?: number;
      totalBytesReceived?: number;
      TotalBytesReceived?: number;
      totalBytesSent?: number;
      TotalBytesSent?: number;
    }

    const mapMedium = (raw: string | number | undefined): ConnectionMedium => {
      if (raw === 1 || String(raw).toLowerCase() === 'wifi') return 'wifi';
      if (raw === 2 || String(raw).toLowerCase() === 'usb') return 'usb';
      if (raw === 3 || String(raw).toLowerCase() === 'bluetooth') return 'bluetooth';
      return 'ethernet';
    };

    const runTick = async () => {
      if (liveServiceConnected) {
        try {
          const res = await fetch('/api/telemetry', {
            headers: { Accept: 'application/json' },
            cache: 'no-store',
          });
          const contentType = res.headers.get('content-type') || '';
          if (res.ok && contentType.includes('application/json')) {
            const snap = (await res.json()) as {
              serviceStatus?: string;
              ServiceStatus?: string;
              combinedDownloadMbps?: number;
              CombinedDownloadMbps?: number;
              combinedUploadMbps?: number;
              CombinedUploadMbps?: number;
              adapters?: ServiceAdapterDto[];
              Adapters?: ServiceAdapterDto[];
            };
            const rawAdapters = snap.adapters ?? snap.Adapters ?? [];
            const mapped: EthernetAdapter[] = rawAdapters.map((a, idx) => {
              const medium = mapMedium(a.medium ?? a.Medium);
              const linkSpeed = Math.max(1, Number(a.linkSpeedMbps ?? a.LinkSpeedMbps ?? 1000));
              const down = Number((a.downloadMbps ?? a.DownloadMbps ?? 0).toFixed(1));
              const up = Number((a.uploadMbps ?? a.UploadMbps ?? 0).toFixed(1));
              const rxBytes = Number(a.totalBytesReceived ?? a.TotalBytesReceived ?? 0);
              const txBytes = Number(a.totalBytesSent ?? a.TotalBytesSent ?? 0);
              const rawPriority = Number(a.priority ?? a.Priority ?? 1);
              const priority = (
                rawPriority === 1 || rawPriority === 2 || rawPriority === 3 || rawPriority === 4
                  ? rawPriority
                  : 1
              ) as 1 | 2 | 3 | 4;
              return {
                id: String(a.id ?? a.Id ?? `nic-${idx}`),
                name: String(a.name ?? a.Name ?? `Adapter ${idx + 1}`),
                medium,
                mediumDetail: MEDIUM_LABELS[medium],
                hardwareName: String(a.description ?? a.Description ?? 'Windows Network Adapter'),
                macAddress: 'Auto-detected',
                ipAddress: String(a.ipAddress ?? a.IpAddress ?? '0.0.0.0'),
                gateway: String(a.gateway ?? a.Gateway ?? '0.0.0.0'),
                subnetMask: '255.255.255.0',
                linkSpeedMbps: linkSpeed,
                status: (a.isUp ?? a.IsUp) ? 'connected' : 'disconnected',
                enabled: true,
                priority,
                weight: Number(a.weight ?? a.Weight ?? 25),
                interfaceMetric: 10,
                mtu: 1500,
                rssEnabled: medium === 'ethernet' || medium === 'wifi',
                smbMultichannel: medium === 'ethernet',
                downloadMbps: down,
                uploadMbps: up,
                latencyMs: Number((a.latencyMs ?? a.LatencyMs ?? 1.5).toFixed(1)),
                packetLossPct: 0,
                totalDownloadedGB: Number((rxBytes / 1_073_741_824).toFixed(2)),
                totalUploadedGB: Number((txBytes / 1_073_741_824).toFixed(2)),
                packetsDispatched: Math.round((rxBytes + txBytes) / 1400),
              };
            });

            if (mapped.length > 0) {
              setAdapters(mapped);
            }
            const statusText = snap.serviceStatus ?? snap.ServiceStatus;
            if (statusText === 'Running' || statusText === 'Stopped' || statusText === 'Starting') {
              setServiceState(statusText);
            }

            const combinedDownMbps = Number((snap.combinedDownloadMbps ?? snap.CombinedDownloadMbps ?? 0).toFixed(1));
            const combinedUpMbps = Number((snap.combinedUploadMbps ?? snap.CombinedUploadMbps ?? 0).toFixed(1));
            const perAdapterDown: Record<string, number> = {};
            const perAdapterUp: Record<string, number> = {};
            for (const nic of mapped) {
              perAdapterDown[nic.id] = nic.downloadMbps;
              perAdapterUp[nic.id] = nic.uploadMbps;
            }
            const now = Date.now();
            const d = new Date(now);
            const label = `${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
            setSamples((prev) => [
              ...prev.slice(-35),
              {
                timestamp: now,
                label,
                combinedDownMbps,
                combinedUpMbps,
                perAdapterDown,
                perAdapterUp,
                activeAdapters: mapped.filter((a) => a.status === 'connected').length,
              },
            ]);
            return;
          }
        } catch {
          // Fall back gracefully if Windows Service restarts transiently
        }
      }

      tickCounterRef.current += 1;
      const target = WORKLOAD_TARGETS[workload];
      const serviceRunning = serviceState === 'Running';
      const { updatedAdapters, combinedDownMbps, combinedUpMbps } = distributeTraffic(
        adaptersRef.current,
        bondingMode,
        target.downMbps,
        target.upMbps,
        serviceRunning,
        tickCounterRef.current,
        settings.enabledMedia
      );

      setAdapters(updatedAdapters);

      const perAdapterDown: Record<string, number> = {};
      const perAdapterUp: Record<string, number> = {};
      for (const nic of updatedAdapters) {
        perAdapterDown[nic.id] = nic.downloadMbps;
        perAdapterUp[nic.id] = nic.uploadMbps;
      }

      const now = Date.now();
      const d = new Date(now);
      const label = `${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;

      setSamples((prev) => [
        ...prev.slice(-35),
        {
          timestamp: now,
          label,
          combinedDownMbps,
          combinedUpMbps,
          perAdapterDown,
          perAdapterUp,
          activeAdapters: updatedAdapters.filter((a) =>
            isAdapterEligible(a, settings.enabledMedia)
          ).length,
        },
      ]);
    };

    const intervalId = window.setInterval(() => {
      void runTick();
    }, Math.max(500, settings.pollingIntervalMs));
    return () => window.clearInterval(intervalId);
  }, [bondingMode, workload, serviceState, settings.pollingIntervalMs, settings.enabledMedia, liveServiceConnected]);

  const topology = useMemo(
    () => detectSameRouterTopology(adapters, settings.enabledMedia),
    [adapters, settings.enabledMedia]
  );
  const combinedDownMbps = useMemo(
    () => Number(adapters.reduce((sum, a) => sum + a.downloadMbps, 0).toFixed(1)),
    [adapters]
  );
  const combinedUpMbps = useMemo(
    () => Number(adapters.reduce((sum, a) => sum + a.uploadMbps, 0).toFixed(1)),
    [adapters]
  );

  const downHeaderFmt = formatSpeed(combinedDownMbps, settings.speedUnit);
  const upHeaderFmt = formatSpeed(combinedUpMbps, settings.speedUnit);

  const handleChangeWorkload = (nextProfile: WorkloadProfile) => {
    setWorkload(nextProfile);
    tickCounterRef.current += 1;
    const target = WORKLOAD_TARGETS[nextProfile];
    const { updatedAdapters, combinedDownMbps: dMbps, combinedUpMbps: uMbps } = distributeTraffic(
      adaptersRef.current,
      bondingMode,
      target.downMbps,
      target.upMbps,
      serviceState === 'Running',
      tickCounterRef.current,
      settings.enabledMedia
    );
    setAdapters(updatedAdapters);
    const now = Date.now();
    const d = new Date(now);
    const label = `${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`;
    const perAdapterDown: Record<string, number> = {};
    const perAdapterUp: Record<string, number> = {};
    for (const nic of updatedAdapters) {
      perAdapterDown[nic.id] = nic.downloadMbps;
      perAdapterUp[nic.id] = nic.uploadMbps;
    }
    setSamples((prev) => [
      ...prev.slice(-35),
      {
        timestamp: now,
        label,
        combinedDownMbps: dMbps,
        combinedUpMbps: uMbps,
        perAdapterDown,
        perAdapterUp,
        activeAdapters: updatedAdapters.filter((a) =>
          isAdapterEligible(a, settings.enabledMedia)
        ).length,
      },
    ]);
  };

  const handleUpdateAdapter = (id: string, patch: Partial<EthernetAdapter>) => {
    setAdapters((prev) =>
      prev.map((nic) => {
        if (nic.id !== id) return nic;
        const updated = { ...nic, ...patch };
        if (patch.status && patch.status !== nic.status) {
          if (patch.status === 'disconnected') {
            appendEvent(
              'warning',
              'Failover',
              nic.name,
              `${nic.name} (${nic.ipAddress}) lost carrier link. Drained active flows and failed over to remaining Ethernet links.`
            );
          } else if (patch.status === 'connected') {
            appendEvent(
              'recovery',
              'Failover',
              nic.name,
              `${nic.name} (${nic.ipAddress}) reconnected to gateway ${nic.gateway}. Rejoined active bond pool.`
            );
          }
        }
        return updated;
      })
    );
  };

  const handleToggleAdapterDrop = (id: string) => {
    const target = adapters.find((a) => a.id === id);
    if (!target) return;
    handleUpdateAdapter(id, {
      status: target.status === 'connected' ? 'disconnected' : 'connected',
    });
  };

  const handleToggleMedium = (medium: ConnectionMedium) => {
    setSettings((prev) => {
      const nextVal = !prev.enabledMedia[medium];
      appendEvent(
        nextVal ? 'recovery' : 'warning',
        'Bonding',
        `${MEDIUM_LABELS[medium]} Media Pool`,
        nextVal
          ? `Re-enabled all ${MEDIUM_LABELS[medium]} connections in the Windows bonding pool.`
          : `Paused all ${MEDIUM_LABELS[medium]} connections. Traffic redistributed across surviving active media.`
      );
      return {
        ...prev,
        enabledMedia: {
          ...prev.enabledMedia,
          [medium]: nextVal,
        },
      };
    });
  };

  const handleAddAdapter = (medium: ConnectionMedium) => {
    if (adapters.length >= 8) return;
    const sameMediumCount = adapters.filter((a) => a.medium === medium).length + 1;
    const octet = 110 + adapters.length;

    const presets: Record<
      ConnectionMedium,
      {
        name: string;
        mediumDetail: string;
        hardwareName: string;
        ip: string;
        gw: string;
        speed: number;
        priority: 1 | 2 | 3;
        latency: number;
        signal?: number;
      }
    > = {
      ethernet: {
        name: `Ethernet ${sameMediumCount}`,
        mediumDetail: '2.5GbE Wired LAN',
        hardwareName: 'ASIX USB-C to 2.5GbE Ethernet Adapter',
        ip: `192.168.1.${octet}`,
        gw: '192.168.1.1',
        speed: 2500,
        priority: 1,
        latency: 1.6,
      },
      wifi: {
        name: `Wi-Fi ${sameMediumCount}`,
        mediumDetail: '5 GHz · Wi-Fi 6 · 88% signal',
        hardwareName: 'TP-Link Archer AX1800 USB Wi-Fi Adapter',
        ip: `192.168.1.${octet}`,
        gw: '192.168.1.1',
        speed: 1200,
        priority: 2,
        latency: 3.8,
        signal: 88,
      },
      usb: {
        name: `USB Tether ${sameMediumCount}`,
        mediumDetail: 'USB-C RNDIS Mobile Uplink',
        hardwareName: 'Apple Mobile Device USB Ethernet',
        ip: `172.20.10.${sameMediumCount + 2}`,
        gw: '172.20.10.1',
        speed: 480,
        priority: 2,
        latency: 19.4,
      },
      bluetooth: {
        name: `Bluetooth PAN ${sameMediumCount}`,
        mediumDetail: 'Bluetooth 5.3 PAN · 81% signal',
        hardwareName: 'Bluetooth Device (Personal Area Network)',
        ip: `192.168.44.${octet}`,
        gw: '192.168.44.1',
        speed: 24,
        priority: 3,
        latency: 29.0,
        signal: 81,
      },
    };

    const p = presets[medium];
    const newNic: EthernetAdapter = {
      id: `${medium}-${Date.now()}`,
      name: p.name,
      medium,
      mediumDetail: p.mediumDetail,
      hardwareName: p.hardwareName,
      macAddress: `9C:6B:00:4F:${String(octet).slice(-2)}:A${sameMediumCount}`,
      ipAddress: p.ip,
      subnetMask: '255.255.255.0',
      gateway: p.gw,
      linkSpeedMbps: p.speed,
      signalStrengthPct: p.signal,
      enabled: true,
      status: 'connected',
      priority: p.priority,
      weight: medium === 'bluetooth' ? 10 : medium === 'usb' ? 20 : 35,
      interfaceMetric: medium === 'ethernet' || medium === 'wifi' ? 10 : 15,
      mtu: 1500,
      rssEnabled: medium === 'ethernet' || medium === 'wifi',
      smbMultichannel: medium === 'ethernet',
      latencyMs: p.latency,
      packetLossPct: 0,
      downloadMbps: 0,
      uploadMbps: 0,
      totalDownloadedGB: 0,
      totalUploadedGB: 0,
      packetsDispatched: 0,
    };

    setAdapters((prev) => [...prev, newNic]);
    appendEvent(
      'info',
      'Bonding',
      newNic.name,
      `Added ${MEDIUM_LABELS[medium]} adapter ${newNic.name} (${newNic.ipAddress}, GW ${newNic.gateway}) to active all-media bond pool.`
    );
  };

  const handleRemoveAdapter = (id: string) => {
    const target = adapters.find((a) => a.id === id);
    setAdapters((prev) => prev.filter((a) => a.id !== id));
    if (target) {
      appendEvent('info', 'Bonding', target.name, `Removed ${target.name} from bonding configuration.`);
    }
  };

  const handleEqualizeWeights = () => {
    setAdapters((prev) => {
      const enabledCount = Math.max(1, prev.filter((a) => a.enabled).length);
      const balancedWeight = Math.round(100 / enabledCount);
      return prev.map((a) => ({
        ...a,
        weight: balancedWeight,
        interfaceMetric: 10,
      }));
    });
    appendEvent(
      'info',
      'Bonding',
      'Bond Pool',
      'Auto-balanced adapter weights and equalized Windows interface metrics to 10.'
    );
  };

  const handleAddRule = (ruleInput: Omit<ConnectionRule, 'id' | 'matchedFlows'>) => {
    const created: ConnectionRule = {
      ...ruleInput,
      id: `rule-${Date.now()}`,
      matchedFlows: 0,
    };
    setRules((prev) => [created, ...prev]);
    appendEvent(
      'info',
      'Routing',
      created.processName,
      `Added connection rule "${created.name}" (${created.protocol} ${created.portRange} -> ${created.action}).`
    );
  };

  const handleToggleRule = (id: string) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  };

  const handleDeleteRule = (id: string) => {
    const target = rules.find((r) => r.id === id);
    setRules((prev) => prev.filter((r) => r.id !== id));
    if (target) {
      appendEvent('info', 'Routing', target.processName, `Deleted connection rule "${target.name}".`);
    }
  };

  const handleStartService = () => {
    setServiceState('Running');
    appendEvent(
      'recovery',
      'Service',
      'EtherBondService',
      'Windows Service started. Resumed multi-Ethernet same-router aggregation.'
    );
  };

  const handleStopService = () => {
    setServiceState('Stopped');
    appendEvent(
      'warning',
      'Service',
      'EtherBondService',
      'Windows Service stopped. Traffic reverted to default single-adapter Windows routing.'
    );
  };

  const handleRestartService = () => {
    setServiceState('Starting');
    setTimeout(() => {
      setServiceState('Running');
      appendEvent(
        'info',
        'Service',
        'EtherBondService',
        'EtherBondService restarted cleanly. Re-verified interface metrics and Named Pipe IPC.'
      );
    }, 350);
  };

  const handleToggleService = () => {
    if (serviceState === 'Running') {
      handleStopService();
    } else {
      handleStartService();
    }
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleResetDefaults = () => {
    setSettings(INITIAL_SETTINGS);
    setBondingMode('same-router-multipath');
    setAdapters(INITIAL_ADAPTERS);
    setRules(INITIAL_RULES);
    appendEvent('info', 'Service', 'EtherBondService', 'Restored default EtherBond configuration.');
  };

  const currentNavItem = NAV_ITEMS.find((n) => n.id === activeNav) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
      {/* Desktop Left Sidebar (248px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0F1521]">
        {/* Brand Wordmark */}
        <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-slate-800/90">
          <button
            type="button"
            onClick={() => setActiveNav('overview')}
            className="text-lg font-display font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap"
          >
            EtherBond
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Main navigation" className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600/12 text-blue-600 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Quiet Sidebar Footer with Creator Attribution */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800/90 text-xs text-slate-500 dark:text-slate-400 space-y-1">
          <div className="flex items-center justify-between">
            <span>Version {APP_VERSION}</span>
            <span className="font-mono text-[11px]">{serviceState}</span>
          </div>
          <div>
            Created by{' '}
            <a
              href={CREATOR_GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-slate-700 dark:text-slate-300 hover:text-blue-500 hover:underline"
            >
              {APP_CREATOR}
            </a>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] bg-white dark:bg-[#0F1521] border-r border-slate-200 dark:border-slate-800 flex flex-col z-10">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <span className="text-base font-display font-bold text-slate-900 dark:text-white">
                EtherBond
              </span>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav aria-label="Mobile navigation" className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-blue-600/12 text-blue-600 dark:text-blue-400'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on Left — Tray Monitor + 1 Primary CTA on Right */}
        <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0F1521] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 dark:text-slate-500 hidden sm:inline whitespace-nowrap">
                EtherBond
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <h1 className="font-display font-semibold text-slate-900 dark:text-slate-50 truncate">
                {currentNavItem.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Interactive Windows System Tray Speed Button */}
            <button
              type="button"
              onClick={() => setTrayFlyoutOpen((v) => !v)}
              aria-expanded={trayFlyoutOpen}
              aria-label="Toggle Windows System Tray Speed Monitor"
              className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <TrayIconGraphic
                downMbps={combinedDownMbps}
                upMbps={combinedUpMbps}
                capacityMbps={topology.totalLinkCapacityMbps}
                style={settings.trayIconStyle}
                serviceRunning={serviceState === 'Running'}
              />
              <span className="hidden sm:inline font-mono text-xs tabular-nums text-slate-700 dark:text-slate-200">
                ↓ {downHeaderFmt.value} {downHeaderFmt.unitLabel} · ↑ {upHeaderFmt.value} {upHeaderFmt.unitLabel}
              </span>
            </button>

            <button
              type="button"
              onClick={() => downloadWindowsBundleZip(bondingMode, settings, adapters, rules)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download Windows App</span>
              <span className="sm:hidden">Export</span>
            </button>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
          {activeNav === 'overview' && (
            <OverviewView
              adapters={adapters}
              enabledMedia={settings.enabledMedia}
              samples={samples}
              combinedDownMbps={combinedDownMbps}
              combinedUpMbps={combinedUpMbps}
              capacityMbps={topology.totalLinkCapacityMbps}
              isSameRouter={topology.isSameRouter}
              sharedGateway={topology.sharedGateway}
              mediaCounts={topology.mediaCounts}
              bondingMode={bondingMode}
              serviceState={serviceState}
              speedUnit={settings.speedUnit}
              workload={workload}
              onChangeWorkload={handleChangeWorkload}
              onToggleAdapterDrop={handleToggleAdapterDrop}
              onOpenAdapters={() => setActiveNav('adapters')}
              onOpenTrayFlyout={() => setTrayFlyoutOpen(true)}
            />
          )}

          {activeNav === 'adapters' && (
            <AdaptersView
              adapters={adapters}
              enabledMedia={settings.enabledMedia}
              bondingMode={bondingMode}
              speedUnit={settings.speedUnit}
              isSameRouter={topology.isSameRouter}
              sharedGateway={topology.sharedGateway}
              onChangeMode={(mode) => {
                setBondingMode(mode);
                appendEvent('info', 'Bonding', 'Bond Pool', `Switched traffic distribution strategy to ${mode}.`);
              }}
              onToggleMedium={handleToggleMedium}
              onUpdateAdapter={handleUpdateAdapter}
              onAddAdapter={handleAddAdapter}
              onRemoveAdapter={handleRemoveAdapter}
              onEqualizeWeights={handleEqualizeWeights}
            />
          )}

          {activeNav === 'rules' && (
            <RulesView
              rules={rules}
              adapters={adapters}
              onAddRule={handleAddRule}
              onToggleRule={handleToggleRule}
              onDeleteRule={handleDeleteRule}
            />
          )}

          {activeNav === 'logs' && (
            <UsageLogsView
              usageHistory={usageHistory}
              eventLogs={eventLogs}
              adapters={adapters}
              onClearEvents={() => setEventLogs([])}
            />
          )}

          {activeNav === 'service' && (
            <ServiceExportView
              serviceState={serviceState}
              bondingMode={bondingMode}
              settings={settings}
              adapters={adapters}
              rules={rules}
              onStartService={handleStartService}
              onStopService={handleStopService}
              onRestartService={handleRestartService}
              onUpdateSettings={handleUpdateSettings}
            />
          )}

          {activeNav === 'settings' && (
            <SettingsView
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onResetDefaults={handleResetDefaults}
            />
          )}
        </main>
      </div>

      {/* Interactive Windows System Tray Speed Flyout */}
      <TrayFlyout
        open={trayFlyoutOpen}
        onClose={() => setTrayFlyoutOpen(false)}
        combinedDownMbps={combinedDownMbps}
        combinedUpMbps={combinedUpMbps}
        capacityMbps={topology.totalLinkCapacityMbps}
        adapters={adapters}
        enabledMedia={settings.enabledMedia}
        serviceState={serviceState}
        speedUnit={settings.speedUnit}
        trayIconStyle={settings.trayIconStyle}
        isSameRouter={topology.isSameRouter}
        sharedGateway={topology.sharedGateway}
        onToggleService={handleToggleService}
        onRestartService={handleRestartService}
        onOpenSection={(section) => setActiveNav(section)}
      />
    </div>
  );
}
