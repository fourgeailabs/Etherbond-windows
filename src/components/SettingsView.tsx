import React, { useState } from 'react';
import { ChevronDown, ChevronRight, ExternalLink, FileText, History, Moon, Sun } from 'lucide-react';
import type { AppSettings, SpeedUnit, TrayIconStyle } from '../core/types';
import {
  APP_CREATOR,
  APP_VERSION,
  CREATOR_GITHUB_URL,
  RELEASE_NOTES,
  toggleExclusiveAccordion,
} from '../core/bondingEngine';
import { LICENSE_TEXT } from '../core/windowsBundle';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetDefaults: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onResetDefaults,
}) => {
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  // Every update notice dropdown starts CLOSED (null) and opens exclusively on click
  const [openReleaseVersion, setOpenReleaseVersion] = useState<string | null>(null);
  const [licenseExpanded, setLicenseExpanded] = useState(false);

  const handleToggleRelease = (version: string) => {
    setOpenReleaseVersion((prev) => toggleExclusiveAccordion(prev, version));
  };

  return (
    <div className="space-y-6">
      {/* General, Tray Icon & Appearance */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              System Tray & Interface Preferences
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Customize speed readouts, taskbar icon meter style, polling rate, and dashboard theme
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setWhatsNewOpen(true);
                setOpenReleaseVersion(null);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-500 transition-colors whitespace-nowrap"
            >
              <History className="w-3.5 h-3.5" />
              What&apos;s New
            </button>
            <button
              type="button"
              onClick={onResetDefaults}
              className="px-3 py-2 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              Reset Defaults
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Speed Unit */}
          <div>
            <label htmlFor="setting-speed-unit" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Speed Display Unit
            </label>
            <select
              id="setting-speed-unit"
              value={settings.speedUnit}
              onChange={(e) => onUpdateSettings({ speedUnit: e.target.value as SpeedUnit })}
              className="w-full rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="Mbps">Megabits / sec (Mbps / Gbps)</option>
              <option value="MB/s">Megabytes / sec (MB/s)</option>
            </select>
          </div>

          {/* Tray Icon Style */}
          <div>
            <label htmlFor="setting-tray-style" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Taskbar Tray Icon Style
            </label>
            <select
              id="setting-tray-style"
              value={settings.trayIconStyle}
              onChange={(e) => onUpdateSettings({ trayIconStyle: e.target.value as TrayIconStyle })}
              className="w-full rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="dual-bars">Dual Speed Bars (Down / Up)</option>
              <option value="numeric">Compact Live Numeric</option>
              <option value="ring-gauge">Throughput Ring Gauge</option>
            </select>
          </div>

          {/* Polling Rate */}
          <div>
            <label htmlFor="setting-polling" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Telemetry Polling Rate
            </label>
            <select
              id="setting-polling"
              value={settings.pollingIntervalMs}
              onChange={(e) =>
                onUpdateSettings({
                  pollingIntervalMs: Number(e.target.value) as 250 | 500 | 1000,
                })
              }
              className="w-full rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
            >
              <option value={250}>250 ms (High Precision)</option>
              <option value={500}>500 ms (Balanced)</option>
              <option value={1000}>1000 ms (Low CPU)</option>
            </select>
          </div>

          {/* Theme Switch */}
          <div>
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Interface Theme
            </span>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'dark' })}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  settings.theme === 'dark'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Dark
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'light' })}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  settings.theme === 'light'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Light
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Same-Router & Failover Thresholds */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-5">
        <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Same-Router Engine & Failover Guardrails
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Fine-tune Windows IP metric equalization, local SOCKS5 flow proxy port, and health probe thresholds
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div>
            <label htmlFor="setting-proxy-port" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Local Multi-Path Proxy Port
            </label>
            <input
              id="setting-proxy-port"
              type="number"
              min={1024}
              max={65535}
              value={settings.localProxyPort}
              onChange={(e) => onUpdateSettings({ localProxyPort: Number(e.target.value) || 10808 })}
              className="w-full rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="setting-failover-ms" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Failover Ping Timeout (ms)
            </label>
            <input
              id="setting-failover-ms"
              type="number"
              min={50}
              max={3000}
              step={50}
              value={settings.failoverThresholdMs}
              onChange={(e) => onUpdateSettings({ failoverThresholdMs: Number(e.target.value) || 250 })}
              className="w-full rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="setting-relay" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Optional Relay Tunnel Endpoint
            </label>
            <input
              id="setting-relay"
              type="text"
              value={settings.relayEndpoint}
              onChange={(e) => onUpdateSettings({ relayEndpoint: e.target.value })}
              className="w-full rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
          <label className="inline-flex items-center gap-2.5 text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.equalizeInterfaceMetrics}
              onChange={(e) => onUpdateSettings({ equalizeInterfaceMetrics: e.target.checked })}
              className="accent-blue-600"
            />
            <span>Equalize Windows Interface Metrics (Metric = 10) for same-router NICs</span>
          </label>
          <label className="inline-flex items-center gap-2.5 text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.enableSmbMultichannel}
              onChange={(e) => onUpdateSettings({ enableSmbMultichannel: e.target.checked })}
              className="accent-blue-600"
            />
            <span>Enable Windows SMB Multichannel automatically at boot</span>
          </label>
          <label className="inline-flex items-center gap-2.5 text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.autoFailoverEnabled}
              onChange={(e) => onUpdateSettings({ autoFailoverEnabled: e.target.checked })}
              className="accent-blue-600"
            />
            <span>Enable automatic sub-second gateway failover detection</span>
          </label>
          <label className="inline-flex items-center gap-2.5 text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.sameRouterArpIsolation}
              onChange={(e) => onUpdateSettings({ sameRouterArpIsolation: e.target.checked })}
              className="accent-blue-600"
            />
            <span>Bind explicit per-NIC source IP sockets to bypass single-gateway OS routing</span>
          </label>
        </div>
      </section>

      {/* What's New Modal/Drawer triggered from Settings */}
      {whatsNewOpen && (
        <section
          role="dialog"
          aria-label="What's New Release History"
          className="rounded-xl bg-white dark:bg-[#111827] border border-blue-500/40 p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                What&apos;s New — Release History
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Current version {APP_VERSION}. Select any release below to inspect its changelog.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setWhatsNewOpen(false)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              Close
            </button>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            {RELEASE_NOTES.map((release) => {
              const isOpen = openReleaseVersion === release.version;
              return (
                <div key={release.version} className="bg-slate-50/50 dark:bg-slate-900/40">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => handleToggleRelease(release.version)}
                    className="w-full flex items-center justify-between gap-4 px-4 py-3.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-blue-500 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          Version {release.version} — {release.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {release.date}
                          {release.isCurrent ? ' · Current Update' : ''}
                        </p>
                      </div>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-11 pb-4 pt-1 text-xs text-slate-700 dark:text-slate-300 space-y-2 border-t border-slate-200/70 dark:border-slate-800/80">
                      <ul className="list-disc pl-4 space-y-1.5">
                        {release.highlights.map((item, idx) => (
                          <li key={idx} className="leading-relaxed">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* About Section (Required: FourgeAI LABS link + GitHub Repo link + License) */}
      <section
        id="about-section"
        aria-label="About EtherBond"
        className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6 space-y-5"
      >
        <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            About EtherBond
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            All-Network Windows Bonding Service (Ethernet, Wi-Fi, USB, Bluetooth) &amp; System Tray Speed Monitor
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 text-sm">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Application Version</p>
            <p className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
              {APP_VERSION}
            </p>
          </div>

          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">App Creator</p>
            <a
              href={CREATOR_GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-blue-600 dark:text-blue-400 hover:underline mt-1"
            >
              <span>{APP_CREATOR}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">App GitHub Page</p>
            <a
              href={`${CREATOR_GITHUB_URL}/etherbond-windows`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-blue-600 dark:text-blue-400 hover:underline mt-1"
            >
              <span>github.com/fourgeailabs/etherbond-windows</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Copyright © 2026 FourgeAI Labs / FourgeMan. All Rights Reserved.
            </div>
            <button
              type="button"
              aria-expanded={licenseExpanded}
              onClick={() => setLicenseExpanded((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400"
            >
              <FileText className="w-3.5 h-3.5" />
              {licenseExpanded ? 'Hide Proprietary License' : 'View FourgeAI Labs License v1.0'}
            </button>
          </div>

          {licenseExpanded && (
            <pre className="p-4 rounded-lg bg-slate-50 dark:bg-[#090D14] border border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap max-h-64 overflow-y-auto leading-relaxed">
              {LICENSE_TEXT}
            </pre>
          )}
        </div>
      </section>
    </div>
  );
};
