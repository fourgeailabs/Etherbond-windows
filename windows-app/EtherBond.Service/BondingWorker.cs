using System.Diagnostics;
using System.IO.Pipes;
using System.Net.NetworkInformation;
using System.Text;
using System.Text.Json;
using EtherBond.Core.Engine;
using EtherBond.Core.Models;
using Microsoft.Extensions.Options;

namespace EtherBond.Service;

/// <summary>
/// Boot-started Windows Service worker that:
/// 1. Equalizes Ethernet interface metrics and enables SMB Multichannel + RSS for same-router aggregation.
/// 2. Hosts the MultiPathProxyServer to stripe outbound TCP/UDP flows across every physical Ethernet IP.
/// 3. Samples real-time upload/download bytes/sec per NIC and streams combined telemetry via Named Pipe to the Tray app.
/// 4. Runs continuous gateway ping health probes for automatic sub-second failover.
/// </summary>
public sealed class BondingWorker : BackgroundService
{
    private const string PipeName = "EtherBondServicePipe";
    private readonly ILogger<BondingWorker> _logger;
    private readonly IOptionsMonitor<BondConfig> _config;
    private readonly TrafficDistributionEngine _engine;
    private readonly MultiPathProxyServer _proxy;
    private readonly Dictionary<string, (long Rx, long Tx, DateTimeOffset At)> _prevCounters = new();
    private volatile TelemetrySnapshot? _latestSnapshot;
    private bool _optimizationsApplied;

    // Pre-EtherBond Windows networking settings are persisted here before the first
    // optimization is applied, so a stop, crash, or uninstall can put the machine
    // back exactly as it was. The uninstall script reads the same file.
    private static string OriginalSettingsPath => Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData),
        "EtherBond",
        "original-settings.json");

    private sealed class OriginalAdapterMetric
    {
        public string Name { get; set; } = string.Empty;
        public string AddressFamily { get; set; } = string.Empty;
        public int? InterfaceMetric { get; set; }
        public string? AutomaticMetric { get; set; }
    }

    private sealed class OriginalRssState
    {
        public string Name { get; set; } = string.Empty;
        public bool? Enabled { get; set; }
    }

    private sealed class OriginalSystemSettings
    {
        public List<OriginalAdapterMetric> AdapterMetrics { get; set; } = new();
        public List<OriginalRssState> Rss { get; set; } = new();
        public bool? SmbMultiChannelEnabled { get; set; }
    }

    public TelemetrySnapshot? LatestSnapshot => _latestSnapshot;

    public BondingWorker(
        ILogger<BondingWorker> logger,
        IOptionsMonitor<BondConfig> config,
        TrafficDistributionEngine engine,
        MultiPathProxyServer proxy)
    {
        _logger = logger;
        _config = config;
        _engine = engine;
        _proxy = proxy;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("EtherBondService v1.03.00 starting at system boot (FourgeAI LABS, All-Network Aggregation + Local Dashboard).");

        var cfg = _config.CurrentValue;

        // Startup adapter scan and Windows optimizations run before the first
        // await, so an exception escaping here would fault ExecuteAsync itself.
        // Contain it: a bad adapter enumeration or a failed optimization must
        // degrade bonding, never stop the service (and with it the dashboard).
        try
        {
            _engine.RefreshPhysicalAdapters(cfg);

            if (cfg.EqualizeInterfaceMetrics || cfg.EnableSmbMultichannel)
            {
                ApplyWindowsMultiNicOptimizations(cfg);
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "EtherBond startup adapter scan or optimization failed; the service, proxy, and dashboard will still run, but bonding may be degraded until the next restart.");
        }

        // Launch Named Pipe telemetry server & Multi-Path proxy concurrently
        _ = Task.Run(() => RunNamedPipeServerAsync(stoppingToken), stoppingToken);
        _ = Task.Run(async () =>
        {
            try
            {
                await _proxy.StartAsync(cfg.LocalProxyPort, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                // Normal service shutdown.
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Multi-Path proxy failed to start on port {Port}.", cfg.LocalProxyPort);
            }
        }, stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var currentCfg = _config.CurrentValue;
                _engine.RefreshPhysicalAdapters(currentCfg);
                await SampleTelemetryAndHealthAsync(currentCfg, stoppingToken);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error in EtherBond telemetry/health loop.");
            }

            try
            {
                await Task.Delay(Math.Clamp(_config.CurrentValue.TelemetryIntervalMs, 250, 2000), stoppingToken);
            }
            catch (OperationCanceledException)
            {
                // Service is stopping; exit the loop quietly instead of
                // faulting ExecuteAsync during shutdown.
                break;
            }
        }
    }

    public override async Task StopAsync(CancellationToken cancellationToken)
    {
        // Put the original Windows interface metrics, RSS state, and SMB
        // Multichannel setting back before the service goes away. The saved
        // settings file is left in place so the uninstall script can restore
        // from it as well (and deletes it after a successful restore).
        if (_optimizationsApplied)
        {
            RestoreOriginalSettings();
        }

        await base.StopAsync(cancellationToken);
    }

    private async Task SampleTelemetryAndHealthAsync(BondConfig cfg, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var nics = NetworkInterface.GetAllNetworkInterfaces();
        var telemetryList = new List<AdapterTelemetry>();
        double totalDownMbps = 0;
        double totalUpMbps = 0;

        foreach (var ep in _engine.Endpoints)
        {
            var nic = nics.FirstOrDefault(n => n.Id == ep.Id);
            if (nic is null) continue;

            var stats = nic.GetIPv4Statistics();
            double downMbps = 0;
            double upMbps = 0;

            if (_prevCounters.TryGetValue(ep.Id, out var prev))
            {
                double elapsedSec = Math.Max(0.1, (now - prev.At).TotalSeconds);
                long rxDelta = Math.Max(0, stats.BytesReceived - prev.Rx);
                long txDelta = Math.Max(0, stats.BytesSent - prev.Tx);
                downMbps = Math.Round((rxDelta * 8.0) / (elapsedSec * 1_000_000.0), 2);
                upMbps = Math.Round((txDelta * 8.0) / (elapsedSec * 1_000_000.0), 2);
            }

            _prevCounters[ep.Id] = (stats.BytesReceived, stats.BytesSent, now);

            // Health probe to upstream router gateway for sub-second failover
            double latencyMs = ep.LatencyMs;
            bool healthy = nic.OperationalStatus == OperationalStatus.Up;
            if (healthy && cfg.AutoFailoverEnabled && !string.IsNullOrEmpty(ep.Gateway))
            {
                try
                {
                    using var ping = new Ping();
                    var reply = await ping.SendPingAsync(ep.Gateway, cfg.FailoverThresholdMs);
                    healthy = reply.Status == IPStatus.Success;
                    if (healthy) latencyMs = Math.Max(0.5, reply.RoundtripTime);
                }
                catch
                {
                    healthy = false;
                }
            }

            _engine.UpdateEndpointHealth(ep.Id, downMbps + upMbps, latencyMs, healthy);

            if (healthy)
            {
                totalDownMbps += downMbps;
                totalUpMbps += upMbps;
            }

            telemetryList.Add(new AdapterTelemetry(
                ep.Id,
                ep.Name,
                ep.Medium,
                nic.Description,
                ep.LocalIp.ToString(),
                ep.Gateway,
                ep.LinkSpeedMbps,
                healthy,
                ep.Priority,
                ep.Weight,
                downMbps,
                upMbps,
                latencyMs,
                stats.BytesReceived,
                stats.BytesSent));
        }

        var (sameRouter, sharedGw) = _engine.DetectSameRouterTopology();
        _latestSnapshot = new TelemetrySnapshot(
            now,
            "Running",
            cfg.Strategy,
            sameRouter,
            sharedGw,
            Math.Round(totalDownMbps, 2),
            Math.Round(totalUpMbps, 2),
            telemetryList);
    }

    private async Task RunNamedPipeServerAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try
            {
                await using var pipe = new NamedPipeServerStream(
                    PipeName,
                    PipeDirection.Out,
                    NamedPipeServerStream.MaxAllowedServerInstances,
                    PipeTransmissionMode.Message,
                    PipeOptions.Asynchronous);

                await pipe.WaitForConnectionAsync(ct);

                while (pipe.IsConnected && !ct.IsCancellationRequested)
                {
                    var snap = _latestSnapshot;
                    if (snap is not null)
                    {
                        var json = JsonSerializer.Serialize(snap) + "\n";
                        var bytes = Encoding.UTF8.GetBytes(json);
                        await pipe.WriteAsync(bytes, ct);
                        await pipe.FlushAsync(ct);
                    }
                    await Task.Delay(500, ct);
                }
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Named pipe telemetry server error; retrying.");
                await Task.Delay(1000, ct);
            }
        }
    }

    private void ApplyWindowsMultiNicOptimizations(BondConfig cfg)
    {
        try
        {
            var commands = new List<string>();
            if (cfg.EqualizeInterfaceMetrics)
            {
                foreach (var ep in _engine.Endpoints)
                {
                    commands.Add($"Set-NetIPInterface -InterfaceAlias '{ep.Name}' -InterfaceMetric 10 -ErrorAction SilentlyContinue;");
                    commands.Add($"Enable-NetAdapterRss -Name '{ep.Name}' -ErrorAction SilentlyContinue;");
                }
            }

            if (cfg.EnableSmbMultichannel)
            {
                commands.Add("Set-SmbClientConfiguration -EnableMultiChannel $true -Confirm:$false -ErrorAction SilentlyContinue;");
            }

            if (commands.Count == 0) return;

            // Save the pre-EtherBond state first, so a stop or uninstall can undo
            // every change made below. An existing file is never overwritten: it
            // holds the true originals captured before the very first change,
            // which matters after a crash where this run did not make the changes
            // that are currently in effect.
            CaptureOriginalSettings(cfg);

            RunPowerShell(string.Join(" ", commands), 5000);
            _optimizationsApplied = true;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Could not apply optional Windows PowerShell NIC optimizations.");
        }
    }

    private void CaptureOriginalSettings(BondConfig cfg)
    {
        try
        {
            if (File.Exists(OriginalSettingsPath))
            {
                _logger.LogInformation(
                    "Original settings file already exists at {Path}; keeping the first captured originals.",
                    OriginalSettingsPath);
                return;
            }

            var commands = new List<string> { "$metrics = @(); $rssStates = @();" };
            if (cfg.EqualizeInterfaceMetrics)
            {
                foreach (var ep in _engine.Endpoints)
                {
                    var alias = ep.Name.Replace("'", "''");
                    commands.Add($"foreach ($fam in @('IPv4','IPv6')) {{ $i = Get-NetIPInterface -InterfaceAlias '{alias}' -AddressFamily $fam -ErrorAction SilentlyContinue | Select-Object -First 1; if ($i) {{ $metrics += [pscustomobject]@{{ Name = '{alias}'; AddressFamily = $fam; InterfaceMetric = [int]$i.InterfaceMetric; AutomaticMetric = $i.AutomaticMetric.ToString() }} }} }};");
                    commands.Add($"$r = Get-NetAdapterRss -Name '{alias}' -ErrorAction SilentlyContinue; if ($r) {{ $rssStates += [pscustomobject]@{{ Name = '{alias}'; Enabled = [bool]$r.Enabled }} }};");
                }
            }

            commands.Add(cfg.EnableSmbMultichannel
                ? "$smbCfg = Get-SmbClientConfiguration -ErrorAction SilentlyContinue; $smbVal = if ($smbCfg) { [bool]$smbCfg.EnableMultiChannel } else { $null };"
                : "$smbVal = $null;");
            commands.Add("[pscustomobject]@{ AdapterMetrics = $metrics; Rss = $rssStates; SmbMultiChannelEnabled = $smbVal } | ConvertTo-Json -Depth 4 -Compress;");

            var json = RunPowerShell(string.Join(" ", commands), 15000);
            if (string.IsNullOrWhiteSpace(json))
            {
                _logger.LogWarning("Could not read current Windows NIC settings; original settings were not saved, so automatic restore on stop may be unavailable.");
                return;
            }

            Directory.CreateDirectory(Path.GetDirectoryName(OriginalSettingsPath)!);
            File.WriteAllText(OriginalSettingsPath, json.Trim());
            _logger.LogInformation("Saved original Windows NIC settings to {Path} before applying optimizations.", OriginalSettingsPath);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Could not save original Windows NIC settings before applying optimizations.");
        }
    }

    private void RestoreOriginalSettings()
    {
        try
        {
            if (!File.Exists(OriginalSettingsPath)) return;

            var settings = JsonSerializer.Deserialize<OriginalSystemSettings>(File.ReadAllText(OriginalSettingsPath));
            if (settings is null) return;

            var commands = new List<string>();
            foreach (var metric in settings.AdapterMetrics)
            {
                var alias = metric.Name.Replace("'", "''");
                if (string.Equals(metric.AutomaticMetric, "Enabled", StringComparison.OrdinalIgnoreCase))
                {
                    commands.Add($"Set-NetIPInterface -InterfaceAlias '{alias}' -AddressFamily {metric.AddressFamily} -AutomaticMetric Enabled -ErrorAction SilentlyContinue;");
                }
                else if (metric.InterfaceMetric.HasValue)
                {
                    commands.Add($"Set-NetIPInterface -InterfaceAlias '{alias}' -AddressFamily {metric.AddressFamily} -InterfaceMetric {metric.InterfaceMetric.Value} -ErrorAction SilentlyContinue;");
                }
            }

            foreach (var rss in settings.Rss)
            {
                var alias = rss.Name.Replace("'", "''");
                if (rss.Enabled == true)
                    commands.Add($"Enable-NetAdapterRss -Name '{alias}' -ErrorAction SilentlyContinue;");
                else if (rss.Enabled == false)
                    commands.Add($"Disable-NetAdapterRss -Name '{alias}' -ErrorAction SilentlyContinue;");
            }

            if (settings.SmbMultiChannelEnabled.HasValue)
            {
                commands.Add($"Set-SmbClientConfiguration -EnableMultiChannel ${settings.SmbMultiChannelEnabled.Value.ToString().ToLowerInvariant()} -Confirm:$false -ErrorAction SilentlyContinue;");
            }

            if (commands.Count == 0) return;

            RunPowerShell(string.Join(" ", commands), 15000);
            _logger.LogInformation("Restored original Windows NIC settings from {Path}.", OriginalSettingsPath);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Could not restore original Windows NIC settings.");
        }
    }

    private string? RunPowerShell(string command, int timeoutMs)
    {
        var psi = new ProcessStartInfo("powershell.exe", $"-NoProfile -NonInteractive -Command \"{command}\"")
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true
        };
        using var proc = Process.Start(psi);
        if (proc is null) return null;

        var output = proc.StandardOutput.ReadToEnd();
        if (!proc.WaitForExit(timeoutMs))
        {
            try { proc.Kill(); } catch { /* process already gone */ }
            return null;
        }

        return output;
    }
}
