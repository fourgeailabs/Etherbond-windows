import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Play, RefreshCw, Square, Terminal } from 'lucide-react';
import type {
  AppSettings,
  BondingMode,
  ConnectionRule,
  EthernetAdapter,
  ServiceState,
} from '../core/types';
import {
  downloadWindowsBundleZip,
  generateCustomAppSettingsJson,
  getInspectableSourceFiles,
} from '../core/windowsBundle';
import { APP_VERSION } from '../core/bondingEngine';

interface ServiceExportViewProps {
  serviceState: ServiceState;
  bondingMode: BondingMode;
  settings: AppSettings;
  adapters: EthernetAdapter[];
  rules: ConnectionRule[];
  onStartService: () => void;
  onStopService: () => void;
  onRestartService: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

const GITHUB_BUILD_COMMANDS = [
  {
    id: 'gh-cli',
    label: 'GitHub CLI — Build Setup .exe & Publish GitHub Release',
    command: `gh workflow run build-windows.yml -f version=${APP_VERSION} -f create_release=true`,
    note: `Triggers .github/workflows/build-windows.yml on windows-latest and attaches EtherBond-Setup-v${APP_VERSION}-x64.exe directly to Releases.`,
  },
  {
    id: 'git-tag',
    label: 'Git Tag Push — Auto-Build & Attach .exe to Release',
    command: `git tag v${APP_VERSION} && git push origin v${APP_VERSION}`,
    note: 'Automatically runs the Inno Setup compiler on GitHub and publishes the one-click Windows installer + SHA256SUMS.txt.',
  },
  {
    id: 'local-ps1',
    label: 'Local Windows PowerShell — Build Setup .exe Directly',
    command: `.\\windows-app\\scripts\\build-installer.ps1 -Version ${APP_VERSION}`,
    note: `Compiles dist-windows\\EtherBond-Setup-v${APP_VERSION}-x64.exe locally (requires .NET 8 SDK and Inno Setup 6).`,
  },
];

export const ServiceExportView: React.FC<ServiceExportViewProps> = ({
  serviceState,
  bondingMode,
  settings,
  adapters,
  rules,
  onStartService,
  onStopService,
  onRestartService,
  onUpdateSettings,
}) => {
  const customAppSettings = useMemo(
    () => generateCustomAppSettingsJson(bondingMode, settings, adapters, rules),
    [bondingMode, settings, adapters, rules]
  );

  const sourceFiles = useMemo(
    () => getInspectableSourceFiles(customAppSettings),
    [customAppSettings]
  );

  const [selectedFileId, setSelectedFileId] = useState(sourceFiles[0].id);
  const [copied, setCopied] = useState(false);
  const [copiedCmdId, setCopiedCmdId] = useState<string | null>(null);
  const [downloadNote, setDownloadNote] = useState<string | null>(null);

  const currentFile =
    sourceFiles.find((f) => f.id === selectedFileId) ?? sourceFiles[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleCopyCommand = async (id: string, cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
    } catch {
      // Fallback in headless/non-secure clipboard contexts
    }
    setCopiedCmdId(id);
    setTimeout(() => setCopiedCmdId((prev) => (prev === id ? null : prev)), 1800);
  };

  const handleDownloadZip = () => {
    const fileCount = downloadWindowsBundleZip(bondingMode, settings, adapters, rules);
    setDownloadNote(
      `Downloaded EtherBond-v${APP_VERSION}-Windows-Source-Bundle.zip (${fileCount} files, including GitHub Actions .exe workflow, Inno Setup script, and live appsettings.json).`
    );
  };

  return (
    <div className="space-y-6">
      {/* Windows Boot Service Control */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Windows Boot Service Control (EtherBondService)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Runs natively under NT AUTHORITY\SYSTEM before user sign-in with automatic crash recovery and Named Pipe IPC
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onStartService}
              disabled={serviceState === 'Running' || serviceState === 'Starting'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-45 transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              Start Service
            </button>
            <button
              type="button"
              onClick={onStopService}
              disabled={serviceState === 'Stopped' || serviceState === 'Stopping'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700 disabled:opacity-45 transition-colors whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5" />
              Stop Service
            </button>
            <button
              type="button"
              onClick={onRestartService}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Restart
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-5 text-xs">
          <div>
            <span className="text-slate-500 dark:text-slate-400">Service Status</span>
            <p
              data-testid="windows-service-status"
              className={`font-mono text-sm font-semibold mt-1 ${
                serviceState === 'Running'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {serviceState}
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Startup Type</span>
            <p className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1">
              {settings.startServiceAtBoot ? 'Automatic (Boot)' : 'Manual'}
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Named Pipe Telemetry</span>
            <p className="font-mono text-sm text-slate-900 dark:text-slate-100 mt-1">
              \\.\pipe\EtherBondServicePipe
            </p>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Multi-Path Proxy Port</span>
            <p className="font-mono text-sm text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
              127.0.0.1:{settings.localProxyPort}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 pt-5 mt-5 border-t border-slate-200 dark:border-slate-800 text-xs">
          <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.startServiceAtBoot}
              onChange={(e) => onUpdateSettings({ startServiceAtBoot: e.target.checked })}
              className="accent-blue-600"
            />
            <span>Start EtherBondService automatically at Windows boot</span>
          </label>
          <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.startTrayAtLogin}
              onChange={(e) => onUpdateSettings({ startTrayAtLogin: e.target.checked })}
              className="accent-blue-600"
            />
            <span>Launch System Tray speed monitor at user login</span>
          </label>
        </div>
      </section>

      {/* GitHub Automated Windows Setup (.exe) Build Commands */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-blue-600 dark:text-sky-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                GitHub Automated Windows Installer (.exe) Build Commands
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Run either GitHub command below to compile{' '}
              <span className="font-mono text-slate-700 dark:text-slate-200">
                EtherBond-Setup-v{APP_VERSION}-x64.exe
              </span>{' '}
              automatically via Inno Setup 6 and publish it to GitHub Releases so end users can double-click and install with zero command-line steps.
            </p>
          </div>
          <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
            Output: Setup .exe + Portable .zip
          </span>
        </div>

        <div className="space-y-3 pt-5">
          {GITHUB_BUILD_COMMANDS.map((item) => {
            const isCopied = copiedCmdId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D14] p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {item.label}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {item.note}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyCommand(item.id, item.command)}
                    aria-label={`Copy command: ${item.label}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300/80 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    {isCopied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {isCopied ? 'Copied Command' : 'Copy Command'}
                  </button>
                </div>

                <code className="block rounded-md bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs font-mono text-sky-700 dark:text-sky-300 break-all">
                  {item.command}
                </code>
              </div>
            );
          })}
        </div>
      </section>

      {/* Downloadable Complete Windows C#/.NET 8 Solution & Installer */}
      <section className="rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5 border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-2xl">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Native Windows C# (.NET 8) Solution, Inno Setup & GitHub Workflow
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Export the complete GitHub-ready Windows repository (EtherBond.Core, EtherBond.Service, EtherBond.Tray, Inno Setup .exe script, GitHub Actions workflow, README, LICENSE, and your live customized appsettings.json).
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadZip}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Download Windows Bundle (.zip)
          </button>
        </div>

        {downloadNote && (
          <div
            role="status"
            className="px-6 py-3 bg-emerald-500/10 border-b border-emerald-500/25 text-xs text-emerald-700 dark:text-emerald-300 font-medium"
          >
            {downloadNote}
          </div>
        )}

        {/* File Selector Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50">
          {sourceFiles.map((file) => {
            const active = file.id === currentFile.id;
            return (
              <button
                key={file.id}
                type="button"
                onClick={() => setSelectedFileId(file.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-mono transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm border border-slate-200 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {file.label}
              </button>
            );
          })}
        </div>

        {/* File Info & Copy Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b border-slate-200 dark:border-slate-800 text-xs">
          <div>
            <span className="font-mono text-slate-800 dark:text-slate-200">{currentFile.path}</span>
            <span className="mx-2 text-slate-400">·</span>
            <span className="text-slate-500 dark:text-slate-400">{currentFile.description}</span>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Code'}
          </button>
        </div>

        {/* Source Code Viewer */}
        <pre className="p-6 text-xs font-mono leading-relaxed text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-[#090D14] overflow-x-auto max-h-[420px] overflow-y-auto">
          <code>{currentFile.content}</code>
        </pre>
      </section>
    </div>
  );
};
