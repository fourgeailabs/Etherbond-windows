import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bluetooth,
  Cable,
  Plus,
  Trash2,
  Unplug,
  Usb,
  Wifi,
} from 'lucide-react';
import type {
  AdapterPriority,
  BondingMode,
  ConnectionMedium,
  EthernetAdapter,
  SpeedUnit,
} from '../core/types';
import { MEDIUM_LABELS, formatSpeed } from '../core/bondingEngine';

interface AdaptersViewProps {
  adapters: EthernetAdapter[];
  enabledMedia: Record<ConnectionMedium, boolean>;
  bondingMode: BondingMode;
  speedUnit: SpeedUnit;
  isSameRouter: boolean;
  sharedGateway: string | null;
  onChangeMode: (mode: BondingMode) => void;
  onToggleMedium: (medium: ConnectionMedium) => void;
  onUpdateAdapter: (id: string, patch: Partial<EthernetAdapter>) => void;
  onAddAdapter: (medium: ConnectionMedium) => void;
  onRemoveAdapter: (id: string) => void;
  onEqualizeWeights: () => void;
}

const BONDING_MODES: Array<{
  id: BondingMode;
  title: string;
  subtitle: string;
  sameRouterSupport: string;
}> = [
  {
    id: 'same-router-multipath',
    title: 'All-Media Multi-Path Flow Striping',
    subtitle: 'Binds each outbound TCP/UDP stream across Ethernet, Wi-Fi, USB, and Bluetooth IPs—even when multiple links share one router.',
    sameRouterSupport: 'Recommended for all media + same router',
  },
  {
    id: 'weighted-least-loaded',
    title: 'Weighted Least-Loaded Scheduler',
    subtitle: 'Dynamically routes new flows toward the interface with the highest capacity headroom-to-latency ratio.',
    sameRouterSupport: 'Optimal for mixed Ethernet + Wi-Fi + USB',
  },
  {
    id: 'switch-independent-team',
    title: 'Switch-Independent NIC Team (LBFO / SET)',
    subtitle: 'Windows Layer-2 adapter teaming for wired ports paired with flow-striping overflow onto Wi-Fi/USB.',
    sameRouterSupport: 'Works on standard switches & routers',
  },
  {
    id: 'active-passive-failover',
    title: 'Active-Passive Standby Failover',
    subtitle: 'Routes 100% of traffic through your Priority 1 link and fails over in <250ms to Wi-Fi, USB, or Bluetooth if unplugged.',
    sameRouterSupport: 'Zero-drop cellular & radio backup',
  },
  {
    id: 'relay-packet-striping',
    title: 'UDP Packet-Level Relay Tunnel',
    subtitle: 'Stripes individual packets of a single TCP flow across all Ethernet, Wi-Fi, USB, and Bluetooth links via your relay endpoint.',
    sameRouterSupport: 'Single-stream all-media aggregation',
  },
];

const MEDIA_META: Array<{
  id: ConnectionMedium;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'ethernet', label: 'Ethernet', desc: 'Wired PCIe / USB-LAN 802.3', icon: Cable },
  { id: 'wifi', label: 'Wi-Fi', desc: '802.11ax / Wi-Fi 6E / 7 radios', icon: Wifi },
  { id: 'usb', label: 'USB', desc: 'RNDIS / Phone USB-C Tethering', icon: Usb },
  { id: 'bluetooth', label: 'Bluetooth', desc: 'Bluetooth 5.x PAN Tethering', icon: Bluetooth },
];

export const AdaptersView: React.FC<AdaptersViewProps> = ({
  adapters,
  enabledMedia,
  bondingMode,
  speedUnit,
  isSameRouter,
  sharedGateway,
  onChangeMode,
  onToggleMedium,
  onUpdateAdapter,
  onAddAdapter,
  onRemoveAdapter,
  onEqualizeWeights,
}) => {
  const [newAdapterMedium, setNewAdapterMedium] = useState<ConnectionMedium>('wifi');

  const adjustPriority = (nic: EthernetAdapter, delta: -1 | 1) => {
    const next = Math.min(4, Math.max(1, nic.priority + delta)) as AdapterPriority;
    onUpdateAdapter(nic.id, { priority: next });
  };

  return (
    <div className="space-y-6">
      {/* Global Connection Media Pool Switches (Ethernet, Wi-Fi, USB, Bluetooth) */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
        <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Active Network Media Pool
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Enable or pause entire transport types in the Windows bonding service—Ethernet, Wi-Fi, USB, and Bluetooth all combine automatically when active
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4">
          {MEDIA_META.map((item) => {
            const Icon = item.icon;
            const enabled = enabledMedia[item.id];
            const count = adapters.filter((a) => a.medium === item.id).length;

            return (
              <button
                key={item.id}
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label={`Toggle ${item.label} bonding`}
                onClick={() => onToggleMedium(item.id)}
                className={`text-left p-4 rounded-lg border transition-colors ${
                  enabled
                    ? 'bg-blue-600/10 border-blue-500/70 text-slate-900 dark:text-slate-50'
                    : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon className={`w-4 h-4 ${enabled ? 'text-blue-500' : 'text-slate-400'}`} />
                    <span className="text-sm font-semibold">{item.label}</span>
                  </div>
                  <span
                    className={`text-xs font-medium ${
                      enabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {enabled ? 'Enabled' : 'Paused'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">{item.desc}</p>
                <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-2 tabular-nums">
                  {count} detected {count === 1 ? 'interface' : 'interfaces'}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bonding Strategy Selection */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Traffic Distribution & Bonding Mode
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {isSameRouter
                ? `Detected multiple adapters sharing router gateway ${sharedGateway} alongside mobile/USB uplinks. All-media aggregation is active.`
                : 'Select how EtherBondService balances flows across all connected network interfaces.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onEqualizeWeights}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            Auto-Balance Weights
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 pt-5" role="radiogroup" aria-label="Bonding strategy">
          {BONDING_MODES.map((m) => {
            const selected = bondingMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChangeMode(m.id)}
                className={`text-left p-4 rounded-lg border transition-colors ${
                  selected
                    ? 'bg-blue-600/10 border-blue-500 text-slate-900 dark:text-slate-50'
                    : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <span className="text-sm font-semibold">{m.title}</span>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {m.subtitle}
                </p>
                <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mt-2.5">
                  {m.sameRouterSupport}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Adapter Priority & Tuning */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Adapter Prioritization & Link Tuning ({adapters.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Assign priority tiers (Tier 1 = Highest), tune weights, and simulate adding or unplugging any connection medium
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label="New adapter connection type"
              value={newAdapterMedium}
              onChange={(e) => setNewAdapterMedium(e.target.value as ConnectionMedium)}
              className="rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="ethernet">Ethernet</option>
              <option value="wifi">Wi-Fi</option>
              <option value="usb">USB Tether</option>
              <option value="bluetooth">Bluetooth PAN</option>
            </select>
            <button
              type="button"
              onClick={() => onAddAdapter(newAdapterMedium)}
              disabled={adapters.length >= 8}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Adapter
            </button>
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {adapters.map((nic, idx) => {
            const downFmt = formatSpeed(nic.downloadMbps, speedUnit);
            const upFmt = formatSpeed(nic.uploadMbps, speedUnit);
            const isConnected = nic.status === 'connected';
            const mediaEnabled = enabledMedia[nic.medium];

            return (
              <div
                key={nic.id}
                className={`p-6 space-y-4 ${!mediaEnabled ? 'opacity-60' : ''}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {nic.name}
                      </h3>
                      <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                        {MEDIUM_LABELS[nic.medium]}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {nic.hardwareName}
                      </span>
                      <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        {nic.macAddress}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      IP {nic.ipAddress} / Gateway {nic.gateway} · {nic.mediumDetail} · Live ↓ {downFmt.value} {downFmt.unitLabel} / ↑ {upFmt.value} {upFmt.unitLabel}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateAdapter(nic.id, {
                          status: isConnected ? 'disconnected' : 'connected',
                        })
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                        isConnected
                          ? 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                          : 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-500'
                      }`}
                    >
                      <Unplug className="w-3.5 h-3.5" />
                      {isConnected ? 'Simulate Disconnect' : 'Reconnect'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onUpdateAdapter(nic.id, { enabled: !nic.enabled })}
                      aria-pressed={nic.enabled}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                        nic.enabled
                          ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-600/25'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {nic.enabled ? 'Included in Bond' : 'Excluded'}
                    </button>

                    {idx >= 2 && (
                      <button
                        type="button"
                        onClick={() => onRemoveAdapter(nic.id)}
                        aria-label={`Remove ${nic.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Controls Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-2">
                  <div>
                    <label
                      htmlFor={`priority-${nic.id}`}
                      className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                    >
                      Priority Tier (1 = Primary)
                    </label>
                    <div className="flex items-center gap-1.5">
                      <select
                        id={`priority-${nic.id}`}
                        value={nic.priority}
                        onChange={(e) =>
                          onUpdateAdapter(nic.id, {
                            priority: Number(e.target.value) as AdapterPriority,
                          })
                        }
                        className="flex-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                      >
                        <option value={1}>Tier 1 — Highest Priority</option>
                        <option value={2}>Tier 2 — Secondary</option>
                        <option value={3}>Tier 3 — Overflow</option>
                        <option value={4}>Tier 4 — Backup Only</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => adjustPriority(nic, -1)}
                        disabled={nic.priority === 1}
                        aria-label={`Raise priority for ${nic.name}`}
                        className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => adjustPriority(nic, 1)}
                        disabled={nic.priority === 4}
                        aria-label={`Lower priority for ${nic.name}`}
                        className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <label
                        htmlFor={`weight-${nic.id}`}
                        className="font-medium text-slate-600 dark:text-slate-400"
                      >
                        Traffic Share Weight
                      </label>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {nic.weight}%
                      </span>
                    </div>
                    <input
                      id={`weight-${nic.id}`}
                      type="range"
                      min={5}
                      max={100}
                      step={5}
                      value={nic.weight}
                      onChange={(e) =>
                        onUpdateAdapter(nic.id, { weight: Number(e.target.value) })
                      }
                      className="w-full accent-blue-600 cursor-pointer"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor={`speed-${nic.id}`}
                        className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                      >
                        Link Rate
                      </label>
                      <select
                        id={`speed-${nic.id}`}
                        value={nic.linkSpeedMbps}
                        onChange={(e) =>
                          onUpdateAdapter(nic.id, { linkSpeedMbps: Number(e.target.value) })
                        }
                        className="w-full rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                      >
                        <option value={24}>24 Mbps (BT)</option>
                        <option value={480}>480 Mbps (USB)</option>
                        <option value={1000}>1 Gbps</option>
                        <option value={1200}>1.2 Gbps (Wi-Fi)</option>
                        <option value={2500}>2.5 Gbps</option>
                        <option value={5000}>5 Gbps</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor={`mtu-${nic.id}`}
                        className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
                      >
                        MTU Size
                      </label>
                      <select
                        id={`mtu-${nic.id}`}
                        value={nic.mtu}
                        onChange={(e) =>
                          onUpdateAdapter(nic.id, { mtu: Number(e.target.value) })
                        }
                        className="w-full rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                      >
                        <option value={1500}>1500 (Std)</option>
                        <option value={4088}>4088</option>
                        <option value={9000}>9000 (Jumbo)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-col justify-center gap-2 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={nic.rssEnabled}
                        onChange={(e) =>
                          onUpdateAdapter(nic.id, { rssEnabled: e.target.checked })
                        }
                        className="rounded border-slate-300 dark:border-slate-600 accent-blue-600"
                      />
                      <span>Receive Side Scaling (RSS)</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={nic.smbMultichannel}
                        onChange={(e) =>
                          onUpdateAdapter(nic.id, { smbMultichannel: e.target.checked })
                        }
                        className="rounded border-slate-300 dark:border-slate-600 accent-blue-600"
                      />
                      <span>SMB Multichannel Enabled</span>
                    </label>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
