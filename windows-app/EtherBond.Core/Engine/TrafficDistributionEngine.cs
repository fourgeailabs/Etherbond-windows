using System.Collections.Concurrent;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using EtherBond.Core.Models;

namespace EtherBond.Core.Engine;

/// <summary>
/// Core all-network traffic distribution engine (v1.01.00).
/// Discovers ALL active physical network adapters across Ethernet, Wi-Fi (802.11),
/// USB (RNDIS / NCM / USB Tethering & Dongles), and Bluetooth PAN,
/// balances traffic across shared same-router gateways and multi-ISP gateways,
/// and enforces sub-second automatic failover.
/// </summary>
public sealed class TrafficDistributionEngine
{
    private readonly ConcurrentDictionary<string, ActiveNicEndpoint> _endpoints = new();
    private readonly object _rrLock = new();
    private int _roundRobinCursor;

    public IReadOnlyCollection<ActiveNicEndpoint> Endpoints => _endpoints.Values.ToArray();

    public static AdapterMedium? ClassifyAdapterMedium(NetworkInterface nic)
    {
        var desc = nic.Description ?? string.Empty;
        var name = nic.Name ?? string.Empty;

        // Exclude purely virtual/loopback/tunnel stubs so only real transport links are bonded
        if (nic.NetworkInterfaceType is NetworkInterfaceType.Loopback or NetworkInterfaceType.Tunnel)
            return null;

        if (desc.Contains("Hyper-V", StringComparison.OrdinalIgnoreCase) ||
            desc.Contains("VMware", StringComparison.OrdinalIgnoreCase) ||
            desc.Contains("VirtualBox", StringComparison.OrdinalIgnoreCase) ||
            desc.Contains("WSL", StringComparison.OrdinalIgnoreCase) ||
            desc.Contains("Loopback", StringComparison.OrdinalIgnoreCase) ||
            desc.Contains("WireGuard", StringComparison.OrdinalIgnoreCase) ||
            desc.Contains("TAP-Windows", StringComparison.OrdinalIgnoreCase))
            return null;

        // Bluetooth PAN detection
        if (desc.Contains("Bluetooth", StringComparison.OrdinalIgnoreCase) ||
            name.Contains("Bluetooth", StringComparison.OrdinalIgnoreCase) ||
            desc.Contains("BthPan", StringComparison.OrdinalIgnoreCase))
            return AdapterMedium.Bluetooth;

        // Wi-Fi detection
        if (nic.NetworkInterfaceType == NetworkInterfaceType.Wireless80211 ||
            desc.Contains("Wi-Fi", StringComparison.OrdinalIgnoreCase) ||
            desc.Contains("Wireless", StringComparison.OrdinalIgnoreCase) ||
            desc.Contains("802.11", StringComparison.OrdinalIgnoreCase))
            return AdapterMedium.WiFi;

        // USB Tethering / RNDIS / USB-C LAN dongle detection
        if (desc.Contains("USB", StringComparison.OrdinalIgnoreCase) ||
            desc.Contains("RNDIS", StringComparison.OrdinalIgnoreCase) ||
            desc.Contains("Remote NDIS", StringComparison.OrdinalIgnoreCase) ||
            desc.Contains("Apple Mobile Device", StringComparison.OrdinalIgnoreCase) ||
            desc.Contains("Android", StringComparison.OrdinalIgnoreCase) ||
            name.Contains("USB", StringComparison.OrdinalIgnoreCase))
            return AdapterMedium.Usb;

        // Standard wired Ethernet
        if (nic.NetworkInterfaceType is
            NetworkInterfaceType.Ethernet or
            NetworkInterfaceType.GigabitEthernet or
            NetworkInterfaceType.FastEthernetT or
            NetworkInterfaceType.Ethernet3Megabit)
            return AdapterMedium.Ethernet;

        return null;
    }

    public void RefreshPhysicalAdapters(BondConfig config)
    {
        var discoveredIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var nic in NetworkInterface.GetAllNetworkInterfaces())
        {
            if (nic.OperationalStatus != OperationalStatus.Up)
                continue;

            var medium = ClassifyAdapterMedium(nic);
            if (medium is null || !config.EnabledMedia.IsAllowed(medium.Value))
                continue;

            var ipProps = nic.GetIPProperties();
            var ipv4 = ipProps.UnicastAddresses
                .FirstOrDefault(u => u.Address.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(u.Address))
                ?.Address;

            var gateway = ipProps.GatewayAddresses
                .FirstOrDefault(g => g.Address.AddressFamily == AddressFamily.InterNetwork)
                ?.Address.ToString() ?? string.Empty;

            if (ipv4 is null || string.IsNullOrEmpty(gateway))
                continue;

            var rule = config.Adapters.FirstOrDefault(a =>
                string.Equals(a.Alias, nic.Name, StringComparison.OrdinalIgnoreCase) ||
                string.Equals(a.InterfaceId, nic.Id, StringComparison.OrdinalIgnoreCase));

            if (rule is { Enabled: false })
                continue;

            discoveredIds.Add(nic.Id);

            long speedMbps = nic.Speed > 0
                ? Math.Max(3, nic.Speed / 1_000_000)
                : medium.Value switch
                {
                    AdapterMedium.Bluetooth => 24,
                    AdapterMedium.Usb => 480,
                    AdapterMedium.WiFi => 866,
                    _ => 1000
                };

            int defaultPriority = medium.Value switch
            {
                AdapterMedium.Ethernet => 1,
                AdapterMedium.WiFi => 2,
                AdapterMedium.Usb => 2,
                AdapterMedium.Bluetooth => 3,
                _ => 2
            };

            _endpoints.AddOrUpdate(
                nic.Id,
                _ => new ActiveNicEndpoint
                {
                    Id = nic.Id,
                    Name = nic.Name,
                    Medium = medium.Value,
                    LocalIp = ipv4,
                    Gateway = gateway,
                    LinkSpeedMbps = speedMbps,
                    Priority = rule?.Priority ?? defaultPriority,
                    Weight = Math.Clamp(rule?.Weight ?? 40, 1, 100),
                    IsHealthy = true
                },
                (_, existing) =>
                {
                    existing.Priority = rule?.Priority ?? existing.Priority;
                    existing.Weight = Math.Clamp(rule?.Weight ?? existing.Weight, 1, 100);
                    // Refresh addressing and link data too: an adapter can be renumbered
                    // by DHCP while the service runs, and the proxy binds to LocalIp, so a
                    // stale value here would strand new flows on a dead address.
                    existing.LocalIp = ipv4;
                    existing.Gateway = gateway;
                    existing.LinkSpeedMbps = speedMbps;
                    return existing;
                });
        }

        // Remove disconnected or disabled media adapters immediately for seamless failover
        foreach (var existingId in _endpoints.Keys)
        {
            if (!discoveredIds.Contains(existingId))
            {
                _endpoints.TryRemove(existingId, out _);
            }
        }
    }

    public (bool SameRouter, string? SharedGateway) DetectSameRouterTopology()
    {
        var grouped = _endpoints.Values
            .Where(e => e.IsHealthy)
            .GroupBy(e => e.Gateway)
            .OrderByDescending(g => g.Count())
            .FirstOrDefault(g => g.Count() >= 2);

        return grouped is not null ? (true, grouped.Key) : (false, null);
    }

    public ActiveNicEndpoint? SelectNextEndpoint(BondingStrategy strategy, string? pinnedAdapterAlias = null, string? excludeAdapterId = null)
    {
        var healthy = _endpoints.Values
            .Where(e => e.IsHealthy && !string.Equals(e.Id, excludeAdapterId, StringComparison.OrdinalIgnoreCase))
            .ToList();
        if (healthy.Count == 0)
            return null;

        if (!string.IsNullOrWhiteSpace(pinnedAdapterAlias))
        {
            var pinned = healthy.FirstOrDefault(e =>
                string.Equals(e.Name, pinnedAdapterAlias, StringComparison.OrdinalIgnoreCase));
            if (pinned is not null)
                return pinned;
        }

        if (strategy == BondingStrategy.ActivePassiveFailover)
        {
            return healthy
                .OrderBy(e => e.Priority)
                .ThenBy(e => e.LatencyMs)
                .ThenByDescending(e => e.EffectivePayloadMbps)
                .First();
        }

        if (strategy == BondingStrategy.WeightedLeastLoaded)
        {
            return healthy
                .OrderByDescending(e =>
                {
                    double priorityFactor = e.Priority switch { 1 => 1.0, 2 => 0.72, 3 => 0.45, _ => 0.25 };
                    double headroom = Math.Max(0.05, 1.0 - (e.CurrentLoadMbps / Math.Max(1.0, e.EffectivePayloadMbps)));
                    double latencyFactor = 1.0 / Math.Max(0.5, e.LatencyMs);
                    return headroom * e.Weight * priorityFactor * latencyFactor;
                })
                .First();
        }

        // Multi-Path Flow Striping across all available media with saturation spillover
        var nonSaturated = healthy.Where(e => e.CurrentLoadMbps < e.EffectivePayloadMbps * 0.90).ToList();
        var candidates = nonSaturated.Count > 0 ? nonSaturated : healthy;

        // Latency factor: the lowest latency candidate keeps its full slot count and
        // slower candidates are scaled down toward a 0.25 floor, so new flows favour
        // responsive links without ever fully excluding a healthy adapter.
        double bestLatencyMs = candidates.Min(e => Math.Max(0.5, e.LatencyMs));

        var weightedPool = new List<ActiveNicEndpoint>();
        foreach (var nic in candidates.OrderBy(e => e.Priority))
        {
            double priorityFactor = nic.Priority switch { 1 => 1.0, 2 => 0.72, 3 => 0.45, _ => 0.25 };
            double capacityScale = Math.Clamp(nic.EffectivePayloadMbps / 500.0, 0.25, 4.0);
            double latencyFactor = Math.Clamp(bestLatencyMs / Math.Max(0.5, nic.LatencyMs), 0.25, 1.0);
            int slots = Math.Max(1, (int)Math.Round((nic.Weight / 12.0) * priorityFactor * capacityScale * latencyFactor));
            for (int i = 0; i < slots; i++)
                weightedPool.Add(nic);
        }

        lock (_rrLock)
        {
            _roundRobinCursor = (_roundRobinCursor + 1) % weightedPool.Count;
            return weightedPool[_roundRobinCursor];
        }
    }

    public void UpdateEndpointHealth(string id, double loadMbps, double latencyMs, bool isHealthy)
    {
        if (_endpoints.TryGetValue(id, out var endpoint))
        {
            endpoint.CurrentLoadMbps = loadMbps;
            endpoint.LatencyMs = latencyMs;

            // Hysteresis: a single dropped or lucky probe must not flap an adapter
            // in or out of the pool. Health only changes after 2 consecutive
            // probe results in the same direction.
            if (isHealthy)
            {
                endpoint.ConsecutiveHealthSuccesses++;
                endpoint.ConsecutiveHealthFailures = 0;
                if (!endpoint.IsHealthy && endpoint.ConsecutiveHealthSuccesses >= 2)
                    endpoint.IsHealthy = true;
            }
            else
            {
                endpoint.ConsecutiveHealthFailures++;
                endpoint.ConsecutiveHealthSuccesses = 0;
                if (endpoint.IsHealthy && endpoint.ConsecutiveHealthFailures >= 2)
                    endpoint.IsHealthy = false;
            }
        }
    }
}
