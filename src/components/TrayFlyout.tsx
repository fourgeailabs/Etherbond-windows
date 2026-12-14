import React from 'react';
import { ArrowDown, ArrowUp, Pause, Play, RefreshCw, X } from 'lucide-react';
import type { EthernetAdapter, ServiceState, SpeedUnit, TrayIconStyle } from '../core/types';
import { formatSpeed } from '../core/bondingEngine';

interface TrayIconGraphicProps {
  downMbps: number;
  upMbps: number;
  capacityMbps: number;
  style: TrayIconStyle;
  serviceRunning: boolean;
}

/**
 * Mirrors the exact 16x16 / 24x24 real-time Windows System Tray icon rendered by TrayApplicationContext.cs
 */
export const TrayIconGraphic: React.FC<TrayIconGraphicProps> = ({
  downMbps,
  upMbps,
  capacityMbps,
  style,
  serviceRunning,
}) => {
  const safeCap = Math.max(1000, capacityMbps);
  const downPct = serviceRunning ? Math.min(100, Math.max(8, (downMbps / safeCap) * 100)) : 8;
  const upPct = serviceRunning ? Math.min(100, Math.max(8, (upMbps / safeCap) * 100)) : 8;

  if (style === 'ring-gauge') {
    const r = 8;
    const circ = 2 * Math.PI * r;
    const totalPct = Math.min(100, ((downMbps + upMbps) / (safeCap * 1.4)) * 100);
    const dashOffset = circ - (totalPct / 100) * circ;

    return (
      <svg width="20" height="20" viewBox="0 0 22 22" aria-hidden="true" className="shrink-0">
        <rect x="1" y="1" width="20" height="20" rx="4" className="fill-slate-900 stroke-slate-700" strokeWidth="1" />
        <circle cx="11" cy="11" r={r} fill="none" stroke="#1E293B" strokeWidth="2.5" />
        <circle
          cx="11"
          cy="11"
          r={r}
          fill="none"
          stroke={serviceRunning ? '#38BDF8' : '#64748B'}
          strokeWidth="2.5"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 11 11)"
        />
      </svg>
    );
  }

  if (style === 'numeric') {
    const totalVal = downMbps >= 1000 ? `${(downMbps / 1000).toFixed(1)}G` : `${Math.round(downMbps)}`;
    return (
      <div
        aria-hidden="true"
        className="h-5 min-w-7 px-1 rounded bg-slate-900 border border-slate-700 flex items-center justify-center font-mono text-[9px] font-semibold text-sky-400 tabular-nums"
      >
        {serviceRunning ? totalVal : 'OFF'}
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="w-5 h-5 rounded bg-slate-950 border border-slate-700 p-[3px] flex items-end justify-between gap-[2px] shrink-0"
    >
      <div
        className={`w-[5px] rounded-[1px] transition-all duration-150 ${
          serviceRunning ? 'bg-sky-400' : 'bg-slate-600'
        }`}
        style={{ height: `${downPct}%` }}
      />
      <div
        className={`w-[5px] rounded-[1px] transition-all duration-150 ${
          serviceRunning ? 'bg-emerald-500' : 'bg-slate-600'
        }`}
        style={{ height: `${upPct}%` }}
      />
    </div>
  );
};

interface TrayFlyoutProps {
  open: boolean;
  onClose: () => void;
  combinedDownMbps: number;
  combinedUpMbps: number;
  capacityMbps: number;
  adapters: EthernetAdapter[];
  enabledMedia: Record<'ethernet' | 'wifi' | 'usb' | 'bluetooth', boolean>;
  serviceState: ServiceState;
  speedUnit: SpeedUnit;
  trayIconStyle: TrayIconStyle;
  isSameRouter: boolean;
  sharedGateway: string | null;
  onToggleService: () => void;
  onRestartService: () => void;
  onOpenSection: (section: 'adapters' | 'rules' | 'logs' | 'settings') => void;
}

export const TrayFlyout: React.FC<TrayFlyoutProps> = ({
  open,
  onClose,
  combinedDownMbps,
  combinedUpMbps,
  capacityMbps,
  adapters,
  enabledMedia,
  serviceState,
  speedUnit,
  trayIconStyle,
  isSameRouter,
  sharedGateway,
  onToggleService,
  onRestartService,
  onOpenSection,
}) => {
  if (!open) return null;

  const downFmt = formatSpeed(combinedDownMbps, speedUnit);
  const upFmt = formatSpeed(combinedUpMbps, speedUnit);
  const serviceRunning = serviceState === 'Running';
  const activeCount = adapters.filter(
    (a) => a.enabled && a.status === 'connected' && enabledMedia[a.medium]
  ).length;

  const mediumShort = (m: EthernetAdapter['medium']) =>
    m === 'wifi' ? 'Wi-Fi' : m === 'usb' ? 'USB' : m === 'bluetooth' ? 'BT' : 'ETH';

  return (
    <div
      role="dialog"
      aria-label="Windows System Tray Speed Monitor"
      className="fixed bottom-4 right-4 z-50 w-[356px] max-w-[calc(100vw-2rem)] rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700/90 shadow-2xl overflow-hidden"
    >
      {/* Tray Flyout Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <TrayIconGraphic
            downMbps={combinedDownMbps}
            upMbps={combinedUpMbps}
            capacityMbps={capacityMbps}
            style={trayIconStyle}
            serviceRunning={serviceRunning}
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              EtherBond Tray Monitor
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {serviceState} · {activeCount} active {activeCount === 1 ? 'link' : 'links'} (All Media)
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Tray Monitor Flyout"
          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Live Combined Speeds */}
      <div className="grid grid-cols-2 divide-x divide-slate-200 dark:divide-slate-800 border-b border-slate-200 dark:border-slate-800">
        <div className="p-4">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-1">
            <ArrowDown className="w-3.5 h-3.5 text-sky-500" />
            <span>Combined Down</span>
          </div>
          <p className="font-mono text-xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {downFmt.value}{' '}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
              {downFmt.unitLabel}
            </span>
          </p>
        </div>
        <div className="p-4">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mb-1">
            <ArrowUp className="w-3.5 h-3.5 text-emerald-500" />
            <span>Combined Up</span>
          </div>
          <p className="font-mono text-xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {upFmt.value}{' '}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
              {upFmt.unitLabel}
            </span>
          </p>
        </div>
      </div>

      {/* Same-Router & Multi-Media Status Line */}
      <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
        <span className="truncate">
          {isSameRouter
            ? `All-Media Bond · Shared GW ${sharedGateway}`
            : 'Multi-Gateway All-Media Pool'}
        </span>
        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
          {(capacityMbps / 1000).toFixed(2)} Gbps cap
        </span>
      </div>

      {/* Per-Interface Breakdown */}
      <div className="p-4 space-y-3 max-h-56 overflow-y-auto">
        {adapters.map((nic) => {
          const nicDown = formatSpeed(nic.downloadMbps, speedUnit);
          const nicUp = formatSpeed(nic.uploadMbps, speedUnit);
          const isOnline = nic.enabled && nic.status === 'connected' && enabledMedia[nic.medium];
          const utilPct = isOnline
            ? Math.min(100, Math.round((nic.downloadMbps / Math.max(1, nic.linkSpeedMbps * 0.85)) * 100))
            : 0;

          return (
            <div key={nic.id} className="space-y-1">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                  {nic.name}{' '}
                  <span className="text-slate-400 font-mono text-[11px]">
                    · {mediumShort(nic.medium)}
                  </span>
                </span>
                <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                  {isOnline ? `↓${nicDown.value} ↑${nicUp.value}` : !enabledMedia[nic.medium] ? 'Media Off' : 'Offline'}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${
                    isOnline ? 'bg-sky-500' : 'bg-red-500/60'
                  }`}
                  style={{ width: `${isOnline ? Math.max(2, utilPct) : 0}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Tray Actions */}
      <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 space-y-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleService}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              serviceRunning
                ? 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700'
                : 'bg-blue-600 text-white hover:bg-blue-500'
            }`}
          >
            {serviceRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {serviceRunning ? 'Pause Bonding' : 'Resume Bonding'}
          </button>
          <button
            type="button"
            onClick={onRestartService}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Restart
          </button>
        </div>
        <div className="flex items-center justify-between text-xs pt-1 text-slate-500 dark:text-slate-400">
          <button
            type="button"
            onClick={() => {
              onOpenSection('adapters');
              onClose();
            }}
            className="hover:text-slate-900 dark:hover:text-slate-100 underline-offset-2 hover:underline"
          >
            Prioritize NICs
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenSection('rules');
              onClose();
            }}
            className="hover:text-slate-900 dark:hover:text-slate-100 underline-offset-2 hover:underline"
          >
            Rules
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenSection('logs');
              onClose();
            }}
            className="hover:text-slate-900 dark:hover:text-slate-100 underline-offset-2 hover:underline"
          >
            Usage Logs
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenSection('settings');
              onClose();
            }}
            className="hover:text-slate-900 dark:hover:text-slate-100 underline-offset-2 hover:underline"
          >
            Settings
          </button>
        </div>
      </div>
    </div>
  );
};
