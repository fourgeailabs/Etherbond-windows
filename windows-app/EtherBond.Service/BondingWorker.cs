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
        _logger.LogInformation("EtherBondService v1.03.00 starting at system boot (FourgeAI LABS — All-Network Aggregation + Local Dashboard).");

        var cfg = _config.CurrentValue;
        _engine.RefreshPhysicalAdapters(cfg);

        if (cfg.EqualizeInterfaceMetrics || cfg.EnableSmbMultichannel)
        {
            ApplyWindowsMultiNicOptimizations(cfg);
        }

        // Launch Named Pipe telemetry server & Multi-Path proxy concurrently
        _ = Task.Run(() => RunNamedPipeServerAsync(stoppingToken), stoppingToken);
        _ = Task.Run(() => _proxy.StartAsync(cfg.LocalProxyPort, stoppingToken), stoppingToken);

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

            await Task.Delay(Math.Clamp(_config.CurrentValue.TelemetryIntervalMs, 250, 2000), stoppingToken);
        }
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
            catch
            {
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

            var psi = new ProcessStartInfo("powershell.exe", $"-NoProfile -NonInteractive -Command \"{string.Join(" ", commands)}\"")
            {
                UseShellExecute = false,
                CreateNoWindow = true
            };
            using var proc = Process.Start(psi);
            proc?.WaitForExit(5000);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Could not apply optional Windows PowerShell NIC optimizations.");
        }
    }
}
