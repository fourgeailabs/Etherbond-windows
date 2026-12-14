import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import type { ConnectionRule, EthernetAdapter, RuleAction, RuleProtocol } from '../core/types';
import { validateConnectionRuleInput } from '../core/bondingEngine';

interface RulesViewProps {
  rules: ConnectionRule[];
  adapters: EthernetAdapter[];
  onAddRule: (rule: Omit<ConnectionRule, 'id' | 'matchedFlows'>) => void;
  onToggleRule: (id: string) => void;
  onDeleteRule: (id: string) => void;
}

const ACTION_LABELS: Record<RuleAction, string> = {
  'bond-all': 'Bond All Active NICs',
  'bond-upload-priority': 'Bond (Upload Priority)',
  'pin-lowest-latency': 'Pin Lowest-Latency NIC',
  'pin-adapter': 'Pin Specific Adapter',
  'smb-multichannel': 'SMB Multichannel Striping',
  'failover-only': 'Primary + Failover Only',
};

export const RulesView: React.FC<RulesViewProps> = ({
  rules,
  adapters,
  onAddRule,
  onToggleRule,
  onDeleteRule,
}) => {
  const [search, setSearch] = useState('');
  const [protocolFilter, setProtocolFilter] = useState<'ALL' | RuleProtocol>('ALL');
  const [name, setName] = useState('');
  const [processName, setProcessName] = useState('');
  const [portRange, setPortRange] = useState('');
  const [protocol, setProtocol] = useState<RuleProtocol>('TCP/UDP');
  const [action, setAction] = useState<RuleAction>('bond-all');
  const [targetAdapterId, setTargetAdapterId] = useState<string>(adapters[0]?.id ?? 'eth-1');
  const [priority, setPriority] = useState<'High' | 'Normal' | 'Low'>('High');
  const [formError, setFormError] = useState<string | null>(null);

  const filteredRules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rules.filter((r) => {
      if (protocolFilter !== 'ALL' && r.protocol !== protocolFilter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.processName.toLowerCase().includes(q) ||
        r.portRange.toLowerCase().includes(q)
      );
    });
  }, [rules, search, protocolFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateConnectionRuleInput({ name, processName, portRange });
    if (err) {
      setFormError(err);
      return;
    }

    setFormError(null);
    onAddRule({
      name: name.trim(),
      processName: processName.trim(),
      portRange: portRange.trim(),
      protocol,
      action,
      targetAdapterId: action === 'pin-adapter' ? targetAdapterId : undefined,
      priority,
      enabled: true,
    });

    setName('');
    setProcessName('');
    setPortRange('');
  };

  return (
    <div className="space-y-6">
      {/* Add Connection Rule Form */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
        <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Create Connection Routing Rule
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Control which Windows applications or ports aggregate across all Ethernet links versus pinning to your lowest-latency adapter
          </p>
        </div>

        <form onSubmit={handleSubmit} className="pt-5 space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="rule-name" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Rule Name
              </label>
              <input
                id="rule-name"
                type="text"
                placeholder="e.g. Steam Game Downloads"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label htmlFor="rule-process" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Executable / Process
              </label>
              <input
                id="rule-process"
                type="text"
                placeholder="e.g. steam.exe"
                value={processName}
                onChange={(e) => setProcessName(e.target.value)}
                className="w-full rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label htmlFor="rule-ports" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Port / Port Range
              </label>
              <input
                id="rule-ports"
                type="text"
                placeholder="e.g. 443, 27015-27030"
                value={portRange}
                onChange={(e) => setPortRange(e.target.value)}
                className="w-full rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label htmlFor="rule-protocol" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Protocol
              </label>
              <select
                id="rule-protocol"
                value={protocol}
                onChange={(e) => setProtocol(e.target.value as RuleProtocol)}
                className="w-full rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="TCP/UDP">TCP / UDP</option>
                <option value="TCP">TCP Only</option>
                <option value="UDP">UDP Only</option>
                <option value="SMB">SMB (Port 445)</option>
              </select>
            </div>

            <div>
              <label htmlFor="rule-action" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Routing Policy
              </label>
              <select
                id="rule-action"
                value={action}
                onChange={(e) => setAction(e.target.value as RuleAction)}
                className="w-full rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {(Object.keys(ACTION_LABELS) as RuleAction[]).map((k) => (
                  <option key={k} value={k}>
                    {ACTION_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>

            {action === 'pin-adapter' ? (
              <div>
                <label htmlFor="rule-target-nic" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Target Ethernet Adapter
                </label>
                <select
                  id="rule-target-nic"
                  value={targetAdapterId}
                  onChange={(e) => setTargetAdapterId(e.target.value)}
                  className="w-full rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  {adapters.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.ipAddress})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="rule-priority" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  QoS Queue Priority
                </label>
                <select
                  id="rule-priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as 'High' | 'Normal' | 'Low')}
                  className="w-full rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="High">High Priority</option>
                  <option value="Normal">Normal Priority</option>
                  <option value="Low">Low (Background)</option>
                </select>
              </div>
            )}
          </div>

          {formError && (
            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {formError}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-500 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Connection Rule
            </button>
          </div>
        </form>
      </section>

      {/* Active Rules Table */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Configured Application Rules ({filteredRules.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Filter connection rules"
                placeholder="Search process or port..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 w-48"
              />
            </div>

            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {(['ALL', 'TCP/UDP', 'TCP', 'UDP', 'SMB'] as const).map((proto) => (
                <button
                  key={proto}
                  type="button"
                  onClick={() => setProtocolFilter(proto)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    protocolFilter === proto
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {proto}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredRules.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No connection rules match your filter. Add a new rule above or clear the search input.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-6">Rule & Process</th>
                  <th className="py-3 px-4">Protocol / Ports</th>
                  <th className="py-3 px-4">Routing Policy</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4 text-right">Matched Flows</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {filteredRules.map((rule) => {
                  const targetNic = rule.targetAdapterId
                    ? adapters.find((a) => a.id === rule.targetAdapterId)?.name
                    : null;

                  return (
                    <tr
                      key={rule.id}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                        !rule.enabled ? 'opacity-60' : ''
                      }`}
                    >
                      <td className="py-3.5 px-6">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{rule.name}</p>
                        <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          {rule.processName}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                        {rule.protocol} · {rule.portRange}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300">
                        {ACTION_LABELS[rule.action]}
                        {targetNic ? ` (${targetNic})` : ''}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-400">
                        {rule.priority}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                        {rule.matchedFlows}
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleRule(rule.id)}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                              rule.enabled
                                ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600/25'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {rule.enabled ? 'Active' : 'Paused'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRule(rule.id)}
                            aria-label={`Delete rule ${rule.name}`}
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
