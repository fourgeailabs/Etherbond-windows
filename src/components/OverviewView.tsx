import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bluetooth,
  Cable,
  ShieldAlert,
  SlidersHorizontal,
  Unplug,
  Usb,
  Wifi,
} from 'lucide-react';
import type {
  BondingMode,
  ConnectionMedium,
  EthernetAdapter,
  ServiceState,
  SpeedUnit,
  ThroughputSample,
  WorkloadProfile,
} from '../core/types';
import {
  MEDIUM_EFFICIENCY,
  MEDIUM_LABELS,
  WORKLOAD_TARGETS,
  formatSpeed,
  isAdapterEligible,
} from '../core/bondingEngine';
import { ThroughputChart } from './ThroughputChart';

interface OverviewViewProps {
  adapters: EthernetAdapter[];
  enabledMedia: Record<ConnectionMedium, boolean>;
  samples: ThroughputSample[];
  combinedDownMbps: number;
  combinedUpMbps: number;
  capacityMbps: number;
  isSameRouter: boolean;
  sharedGateway: string | null;
  mediaCounts: Record<ConnectionMedium, number>;
  bondingMode: BondingMode;
  serviceState: ServiceState;
  speedUnit: SpeedUnit;
  workload: WorkloadProfile;
  onChangeWorkload: (profile: WorkloadProfile) => void;
  onToggleAdapterDrop: (id: string) => void;
  onOpenAdapters: () => void;
  onOpenTrayFlyout: () => void;
}

const MODE_LABELS: Record<BondingMode, string> = {
  'same-router-multipath': 'All-Media Multi-Path Flow Striping',
  'weighted-least-loaded': 'Weighted Least-Loaded Scheduler',
  'switch-independent-team': 'Switch-Independent Link Aggregation',
  'active-passive-failover': 'Active-Passive Standby Failover',
  'relay-packet-striping': 'UDP Packet-Level Relay Striping',
};

function MediumIcon({ medium }: { medium: ConnectionMedium }) {
  switch (medium) {
    case 'wifi':
      return <Wifi className="w-3.5 h-3.5 text-sky-500 shrink-0" aria-hidden="true" />;
    case 'usb':
      return <Usb className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-hidden="true" />;
    case 'bluetooth':
      return <Bluetooth className="w-3.5 h-3.5 text-indigo-400 shrink-0" aria-hidden="true" />;
    default:
      return <Cable className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />;
  }
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  adapters,
  enabledMedia,
  samples,
  combinedDownMbps,
  combinedUpMbps,
  capacityMbps,
  isSameRouter,
  sharedGateway,
  mediaCounts,
  bondingMode,
  serviceState,
  speedUnit,
  workload,
  onChangeWorkload,
  onToggleAdapterDrop,
  onOpenAdapters,
  onOpenTrayFlyout,
}) => {
  const [mediumFilter, setMediumFilter] = useState<'all' | ConnectionMedium>('all');

  const downFmt = formatSpeed(combinedDownMbps, speedUnit);
  const upFmt = formatSpeed(combinedUpMbps, speedUnit);
  const capFmt = formatSpeed(capacityMbps, speedUnit);

  const activeAdapters = adapters.filter((a) => isAdapterEligible(a, enabledMedia));
  const disconnectedAdapters = adapters.filter((a) => a.status === 'disconnected');
  const avgLatency =
    activeAdapters.length > 0
      ? (activeAdapters.reduce((sum, a) => sum + a.latencyMs, 0) / activeAdapters.length).toFixed(1)
      : '0.0';

  const secondaryAdapter = adapters[1] ?? adapters[0];
  const isSecondaryDropped = secondaryAdapter?.status === 'disconnected';
  const exceedingSingleNic = combinedDownMbps > 940 || combinedUpMbps > 940;

  const visibleAdapters = useMemo(
    () =>
      mediumFilter === 'all'
        ? adapters
        : adapters.filter((a) => a.medium === mediumFilter),
    [adapters, mediumFilter]
  );

  const activeMediaSummary = (['ethernet', 'wifi', 'usb', 'bluetooth'] as ConnectionMedium[])
    .filter((m) => mediaCounts[m] > 0)
    .map((m) => `${mediaCounts[m]} ${MEDIUM_LABELS[m]}`)
    .join(' · ');

  return (
    <div className="space-y-6">
      {/* Failover Alert Banner */}
      {disconnectedAdapters.length > 0 && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-sm"
        >
          <div className="flex items-center gap-3 text-amber-800 dark:text-amber-300">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              <strong>Failover Active:</strong>{' '}
              {disconnectedAdapters.map((a) => a.name).join(', ')} disconnected. All traffic seamlessly shifted to{' '}
              {activeAdapters.length} surviving network {activeAdapters.length === 1 ? 'link' : 'links'}.
            </span>
          </div>
          {secondaryAdapter && (
            <button
              type="button"
              onClick={() => onToggleAdapterDrop(secondaryAdapter.id)}
              className="px-3 py-1.5 rounded-md text-xs font-medium bg-amber-600 text-white hover:bg-amber-500 transition-colors whitespace-nowrap"
            >
              Reconnect {secondaryAdapter.name}
            </button>
          )}
        </div>
      )}

      {/* Primary KPI Summary Strip */}
      <section
        aria-label="Combined real-time throughput metrics"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800"
      >
        <div className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Combined Download</span>
            <ArrowDown className="w-3.5 h-3.5 text-sky-500" />
          </div>
          <p
            data-testid="combined-download-speed"
            className="font-mono text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums"
          >
            {downFmt.value}{' '}
            <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
              {downFmt.unitLabel}
            </span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {exceedingSingleNic
              ? 'Exceeding single 1GbE link ceiling'
              : `Aggregated across ${activeAdapters.length} network ${activeAdapters.length === 1 ? 'link' : 'links'}`}
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Combined Upload</span>
            <ArrowUp className="w-3.5 h-3.5 text-emerald-500" />
          </div>
          <p
            data-testid="combined-upload-speed"
            className="font-mono text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums"
          >
            {upFmt.value}{' '}
            <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
              {upFmt.unitLabel}
            </span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Balanced across all active media
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Bonded Pool Capacity</span>
            <Cable className="w-3.5 h-3.5 text-blue-500" />
          </div>
          <p className="font-mono text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
            {capFmt.value}{' '}
            <span className="text-sm font-normal text-slate-500 dark:text-slate-400">
              {capFmt.unitLabel}
            </span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 truncate" title={activeMediaSummary}>
            {activeMediaSummary || 'No active links'}
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Avg RTT & Boot Service</span>
          </div>
          <p className="font-mono text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
            {avgLatency}{' '}
            <span className="text-sm font-normal text-slate-500 dark:text-slate-400">ms</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            Service:{' '}
            <span
              className={
                serviceState === 'Running'
                  ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                  : 'text-amber-600 dark:text-amber-400 font-medium'
              }
            >
              {serviceState}
            </span>{' '}
            · Boot start
          </p>
        </div>
      </section>
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        Combined speed applies across multiple connections. A single connection is limited to the speed of one link.
      </p>

      {/* Dominant Focal Anchor: Real-Time Throughput Chart */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Real-Time Combined Throughput Monitor
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Engine: {MODE_LABELS[bondingMode]}
              {isSameRouter ? ` · Shared Router GW ${sharedGateway}` : ''} · Legend:{' '}
              <span className="text-sky-500 font-medium">Download</span> /{' '}
              <span className="text-emerald-500 font-medium">Upload</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {secondaryAdapter && (
              <button
                type="button"
                onClick={() => onToggleAdapterDrop(secondaryAdapter.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                  isSecondaryDropped
                    ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-500'
                    : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Unplug className="w-3.5 h-3.5" />
                {isSecondaryDropped
                  ? `Restore ${secondaryAdapter.name}`
                  : `Simulate ${secondaryAdapter.name} Drop`}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenTrayFlyout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-500 transition-colors whitespace-nowrap"
            >
              Open Tray Flyout
            </button>
          </div>
        </div>

        {/* Workload Traffic Generator Segmented Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Test Traffic Workload
          </span>
          <div
            role="group"
            aria-label="Test Traffic Workload Profiles"
            className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          >
            {(Object.keys(WORKLOAD_TARGETS) as WorkloadProfile[]).map((key) => {
              const active = workload === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onChangeWorkload(key)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {WORKLOAD_TARGETS[key].label}
                </button>
              );
            })}
          </div>
        </div>

        <ThroughputChart
          samples={samples}
          capacityMbps={capacityMbps}
          speedUnit={speedUnit}
        />
      </section>

      {/* All Available Network Interfaces Live Distribution Table */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              All Available Network Connections ({visibleAdapters.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Simultaneous Ethernet, Wi-Fi, USB, and Bluetooth PAN aggregation with real-time per-link telemetry
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Filter interfaces by connection type"
              className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            >
              {(['all', 'ethernet', 'wifi', 'usb', 'bluetooth'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMediumFilter(m)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    mediumFilter === m
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {m === 'all' ? 'All' : MEDIUM_LABELS[m]}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onOpenAdapters}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Prioritize & Configure
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                <th className="py-3 px-6">Interface & Medium</th>
                <th className="py-3 px-4">IP / Gateway</th>
                <th className="py-3 px-4">State</th>
                <th className="py-3 px-4 text-right">Priority / Weight</th>
                <th className="py-3 px-4 text-right">Download</th>
                <th className="py-3 px-4 text-right">Upload</th>
                <th className="py-3 px-6 text-right">Link Utilization</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
              {visibleAdapters.map((nic) => {
                const mediaAllowed = enabledMedia[nic.medium];
                const isOnline = isAdapterEligible(nic, enabledMedia);
                const nicDown = formatSpeed(nic.downloadMbps, speedUnit);
                const nicUp = formatSpeed(nic.uploadMbps, speedUnit);
                const maxEff = Math.max(1, nic.linkSpeedMbps * MEDIUM_EFFICIENCY[nic.medium]);
                const utilPct = isOnline
                  ? Math.min(100, Math.round((nic.downloadMbps / maxEff) * 100))
                  : 0;

                return (
                  <tr
                    key={nic.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-2">
                        <MediumIcon medium={nic.medium} />
                        <p className="font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {nic.name}
                        </p>
                        <span className="text-xs text-slate-400 whitespace-nowrap">
                          · {MEDIUM_LABELS[nic.medium]}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[260px] mt-0.5">
                        {nic.mediumDetail} ·{' '}
                        {nic.linkSpeedMbps >= 1000
                          ? `${(nic.linkSpeedMbps / 1000).toFixed(1)} Gbps`
                          : `${nic.linkSpeedMbps} Mbps`}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                      <div>{nic.ipAddress}</div>
                      <div className="text-slate-500 dark:text-slate-400">GW {nic.gateway}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      <span
                        className={`font-medium ${
                          !mediaAllowed || !nic.enabled
                            ? 'text-slate-500 dark:text-slate-400'
                            : nic.status === 'connected'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {!mediaAllowed
                          ? `${MEDIUM_LABELS[nic.medium]} Paused`
                          : !nic.enabled
                            ? 'Disabled'
                            : nic.status === 'connected'
                              ? 'Connected'
                              : 'Disconnected'}
                      </span>
                      <div className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {isOnline
                          ? `${nic.latencyMs.toFixed(1)} ms · Metric ${nic.interfaceMetric}`
                          : 'Failover bypassed'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                      Tier {nic.priority} / {nic.weight}%
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-sm font-medium text-sky-600 dark:text-sky-400 tabular-nums whitespace-nowrap">
                      {nicDown.value}{' '}
                      <span className="text-xs font-normal text-slate-500">{nicDown.unitLabel}</span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-sm font-medium text-emerald-600 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                      {nicUp.value}{' '}
                      <span className="text-xs font-normal text-slate-500">{nicUp.unitLabel}</span>
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2.5 w-32 justify-end">
                        <div className="w-20 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-200 ${
                              utilPct > 85 ? 'bg-amber-500' : 'bg-sky-500'
                            }`}
                            style={{ width: `${utilPct}%` }}
                          />
                        </div>
                        <span className="font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums w-8">
                          {utilPct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
