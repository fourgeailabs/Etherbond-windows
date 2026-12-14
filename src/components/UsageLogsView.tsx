import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import type { EthernetAdapter, NetworkEventLog, UsageLogPeriod } from '../core/types';
import { usageLogsToCsv } from '../core/bondingEngine';

interface UsageLogsViewProps {
  usageHistory: UsageLogPeriod[];
  eventLogs: NetworkEventLog[];
  adapters: EthernetAdapter[];
  onClearEvents: () => void;
}

export const UsageLogsView: React.FC<UsageLogsViewProps> = ({
  usageHistory,
  eventLogs,
  adapters,
  onClearEvents,
}) => {
  const [granularity, setGranularity] = useState<'daily' | 'hourly'>('daily');
  const [eventSearch, setEventSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | NetworkEventLog['severity']>('all');

  const visiblePeriods = useMemo(
    () => usageHistory.filter((u) => u.granularity === granularity),
    [usageHistory, granularity]
  );

  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    return eventLogs.filter((evt) => {
      if (severityFilter !== 'all' && evt.severity !== severityFilter) return false;
      if (!q) return true;
      return (
        evt.message.toLowerCase().includes(q) ||
        evt.adapterName.toLowerCase().includes(q) ||
        evt.category.toLowerCase().includes(q)
      );
    });
  }, [eventLogs, eventSearch, severityFilter]);

  const totalDownGB = visiblePeriods.reduce((s, p) => s + p.totalDownloadGB, 0);
  const totalUpGB = visiblePeriods.reduce((s, p) => s + p.totalUploadGB, 0);
  const peakMbps = visiblePeriods.reduce((m, p) => Math.max(m, p.peakCombinedMbps), 0);
  const maxBarGB = Math.max(
    10,
    ...visiblePeriods.map((p) => Math.max(p.totalDownloadGB, p.totalUploadGB))
  );

  const handleExportCsv = () => {
    const csv = usageLogsToCsv(usageHistory);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'etherbond-network-usage-logs.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6">
      {/* Aggregate Volume Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {granularity === 'daily' ? '7-Day' : '6-Hour'} Downloaded Volume
          </p>
          <p className="font-mono text-2xl font-semibold text-sky-600 dark:text-sky-400 mt-1 tabular-nums">
            {totalDownGB.toFixed(1)} GB
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {granularity === 'daily' ? '7-Day' : '6-Hour'} Uploaded Volume
          </p>
          <p className="font-mono text-2xl font-semibold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {totalUpGB.toFixed(1)} GB
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Peak Combined Speed Recorded</p>
          <p className="font-mono text-2xl font-semibold text-slate-900 dark:text-slate-50 mt-1 tabular-nums">
            {(peakMbps / 1000).toFixed(2)} Gbps
          </p>
        </div>
      </section>

      {/* Historical Volume Chart */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Historical Bandwidth Consumption
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Combined transfer volume across all bonded Ethernet interfaces · Download (Blue) vs Upload (Green)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setGranularity('daily')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  granularity === 'daily'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Daily (7d)
              </button>
              <button
                type="button"
                onClick={() => setGranularity('hourly')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  granularity === 'hourly'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Hourly (6h)
              </button>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-500 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Clean SVG Grouped Bar Chart */}
        <div className="pt-6 grid grid-cols-1 lg:grid-cols-3 gap-6 items-end">
          <div className="lg:col-span-2">
            <div className="h-56 flex items-end justify-between gap-3 pt-4 border-b border-slate-200 dark:border-slate-800 pb-2">
              {visiblePeriods.map((period) => {
                const downH = Math.max(6, Math.round((period.totalDownloadGB / maxBarGB) * 150));
                const upH = Math.max(6, Math.round((period.totalUploadGB / maxBarGB) * 150));
                const totalGB = period.totalDownloadGB + period.totalUploadGB;
                return (
                  <div key={period.id} className="flex-1 flex flex-col items-center gap-1.5">
                    <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {totalGB.toFixed(0)}G
                    </span>
                    <div className="flex items-end gap-1.5 h-40">
                      <div
                        title={`${period.dateLabel} Download: ${period.totalDownloadGB.toFixed(1)} GB`}
                        className="w-4 sm:w-5 rounded-t bg-sky-500/85 hover:bg-sky-400 transition-colors"
                        style={{ height: `${downH}px` }}
                      />
                      <div
                        title={`${period.dateLabel} Upload: ${period.totalUploadGB.toFixed(1)} GB`}
                        className="w-4 sm:w-5 rounded-t bg-emerald-500/85 hover:bg-emerald-400 transition-colors"
                        style={{ height: `${upH}px` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {period.dateLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cumulative Per-Adapter Share */}
          <div className="space-y-3 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-4 lg:pt-0 lg:pl-6">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Cumulative Per-Adapter Totals
            </h3>
            {adapters.map((nic) => {
              const total = nic.totalDownloadedGB + nic.totalUploadedGB;
              return (
                <div key={nic.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{nic.name}</span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {total.toFixed(1)} GB
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    ↓ {nic.totalDownloadedGB.toFixed(1)} GB · ↑ {nic.totalUploadedGB.toFixed(1)} GB · {nic.packetsDispatched.toLocaleString()} pkts
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Historical Service & Failover Event Audit Log */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Service & Failover Event Log ({filteredEvents.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Search network event log"
                placeholder="Filter events..."
                value={eventSearch}
                onChange={(e) => setEventSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 w-44"
              />
            </div>

            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {(['all', 'info', 'warning', 'recovery'] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                    severityFilter === sev
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClearEvents}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border border-slate-200 dark:border-slate-700"
            >
              Clear Log
            </button>
          </div>
        </div>

        {filteredEvents.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No event log entries match your current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-6">Time</th>
                  <th className="py-2.5 px-4">Level</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Interface</th>
                  <th className="py-2.5 px-6">Event Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {filteredEvents.map((evt) => (
                  <tr key={evt.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-6 font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {evt.timestamp}
                    </td>
                    <td className="py-3 px-4 font-medium capitalize whitespace-nowrap">
                      <span
                        className={
                          evt.severity === 'warning' || evt.severity === 'error'
                            ? 'text-amber-600 dark:text-amber-400'
                            : evt.severity === 'recovery'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-sky-600 dark:text-sky-400'
                        }
                      >
                        {evt.severity}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {evt.category}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      {evt.adapterName}
                    </td>
                    <td className="py-3 px-6 text-slate-700 dark:text-slate-300">
                      {evt.message}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
