using System.Collections.Concurrent;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using EtherBond.Core.Models;

namespace EtherBond.Core.Engine;

/// <summary>
/// Core multi-NIC traffic distribution engine.
/// Discovers all physical Ethernet adapters (including multiple NICs plugged into the same router),
/// scores healthy endpoints using priority, weight, real-time saturation, and latency,
/// and selects the optimal source IP endpoint for explicit outbound socket binding with sub-second failover.
/// </summary>
public sealed class TrafficDistributionEngine
{
    private readonly ConcurrentDictionary<string, ActiveNicEndpoint> _endpoints = new();
    private readonly object _rrLock = new();
    private int _roundRobinCursor;

    public IReadOnlyCollection<ActiveNicEndpoint> Endpoints => _endpoints.Values.ToArray();

    public void RefreshPhysicalEthernetAdapters(BondConfig config)
    {
        var discoveredIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        foreach (var nic in NetworkInterface.GetAllNetworkInterfaces())
        {
            if (nic.OperationalStatus != OperationalStatus.Up)
                continue;

            bool isEthernet = nic.NetworkInterfaceType is
                NetworkInterfaceType.Ethernet or
                NetworkInterfaceType.GigabitEthernet or
                NetworkInterfaceType.FastEthernetT or
                NetworkInterfaceType.Ethernet3Megabit;

            if (!isEthernet)
                continue;

            // Skip virtual/loopback/VPN adapters so only physical Ethernet links are bonded
            if (nic.Description.Contains("Virtual", StringComparison.OrdinalIgnoreCase) ||
                nic.Description.Contains("Hyper-V", StringComparison.OrdinalIgnoreCase) ||
                nic.Description.Contains("Loopback", StringComparison.OrdinalIgnoreCase))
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

            _endpoints.AddOrUpdate(
                nic.Id,
                _ => new ActiveNicEndpoint
                {
                    Id = nic.Id,
                    Name = nic.Name,
                    LocalIp = ipv4,
                    Gateway = gateway,
                    LinkSpeedMbps = Math.Max(100, nic.Speed / 1_000_000),
                    Priority = rule?.Priority ?? 1,
                    Weight = Math.Clamp(rule?.Weight ?? 50, 1, 100),
                    IsHealthy = true
                },
                (_, existing) =>
                {
                    existing.Priority = rule?.Priority ?? existing.Priority;
                    existing.Weight = Math.Clamp(rule?.Weight ?? existing.Weight, 1, 100);
                    return existing;
                });
        }

        // Remove disconnected adapters immediately for seamless failover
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
            .FirstOrDefault(g => g.Count() >= 2);

        return grouped is not null ? (true, grouped.Key) : (false, null);
    }

    public ActiveNicEndpoint? SelectNextEndpoint(BondingStrategy strategy, string? pinnedAdapterAlias = null)
    {
        var healthy = _endpoints.Values.Where(e => e.IsHealthy).ToList();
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
                .ThenByDescending(e => e.LinkSpeedMbps)
                .First();
        }

        if (strategy == BondingStrategy.WeightedLeastLoaded)
        {
            // Pick adapter with highest remaining capacity-to-priority score
            return healthy
                .OrderByDescending(e =>
                {
                    double priorityFactor = e.Priority switch { 1 => 1.0, 2 => 0.72, 3 => 0.45, _ => 0.25 };
                    double headroom = Math.Max(0.05, 1.0 - (e.CurrentLoadMbps / Math.Max(1.0, e.LinkSpeedMbps * 0.94)));
                    double latencyFactor = 1.0 / Math.Max(0.5, e.LatencyMs);
                    return headroom * e.Weight * priorityFactor * latencyFactor;
                })
                .First();
        }

        // Same-Router Multi-Path Flow Striping: weighted round-robin with saturation spillover
        var nonSaturated = healthy.Where(e => e.CurrentLoadMbps < e.LinkSpeedMbps * 0.88).ToList();
        var candidates = nonSaturated.Count > 0 ? nonSaturated : healthy;

        var weightedPool = new List<ActiveNicEndpoint>();
        foreach (var nic in candidates.OrderBy(e => e.Priority))
        {
            double priorityFactor = nic.Priority switch { 1 => 1.0, 2 => 0.72, 3 => 0.45, _ => 0.25 };
            int slots = Math.Max(1, (int)Math.Round((nic.Weight / 10.0) * priorityFactor));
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
            endpoint.IsHealthy = isHealthy;
        }
    }
}
