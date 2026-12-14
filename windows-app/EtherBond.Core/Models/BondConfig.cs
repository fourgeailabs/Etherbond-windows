using System.Net;

namespace EtherBond.Core.Models;

public enum BondingStrategy
{
    SameRouterMultiPath,
    WeightedLeastLoaded,
    SwitchIndependentTeam,
    ActivePassiveFailover,
    RelayPacketStriping
}

public sealed class AdapterRuleConfig
{
    public string InterfaceId { get; set; } = string.Empty;
    public string Alias { get; set; } = string.Empty;
    public bool Enabled { get; set; } = true;
    public int Priority { get; set; } = 1; // 1 = Highest
    public int Weight { get; set; } = 50;  // 1..100
    public int InterfaceMetric { get; set; } = 10;
    public int Mtu { get; set; } = 1500;
}

public sealed class ConnectionRuleConfig
{
    public string Name { get; set; } = string.Empty;
    public string ProcessName { get; set; } = string.Empty;
    public string PortRange { get; set; } = "1-65535";
    public string Protocol { get; set; } = "TCP/UDP";
    public string Action { get; set; } = "bond-all";
    public string? TargetAdapterAlias { get; set; }
    public bool Enabled { get; set; } = true;
}

public sealed class BondConfig
{
    public string Version { get; set; } = "1.00.00";
    public BondingStrategy Strategy { get; set; } = BondingStrategy.SameRouterMultiPath;
    public int LocalProxyPort { get; set; } = 10808;
    public int TelemetryIntervalMs { get; set; } = 500;
    public bool EqualizeInterfaceMetrics { get; set; } = true;
    public bool EnableSmbMultichannel { get; set; } = true;
    public bool AutoFailoverEnabled { get; set; } = true;
    public int FailoverThresholdMs { get; set; } = 250;
    public double PacketLossFailoverPct { get; set; } = 3.5;
    public string RelayEndpoint { get; set; } = string.Empty;
    public List<AdapterRuleConfig> Adapters { get; set; } = new();
    public List<ConnectionRuleConfig> Rules { get; set; } = new();
}

public sealed record AdapterTelemetry(
    string Id,
    string Name,
    string Description,
    string IpAddress,
    string Gateway,
    long LinkSpeedMbps,
    bool IsUp,
    int Priority,
    int Weight,
    double DownloadMbps,
    double UploadMbps,
    double LatencyMs,
    long TotalBytesReceived,
    long TotalBytesSent
);

public sealed record TelemetrySnapshot(
    DateTimeOffset TimestampUtc,
    string ServiceStatus,
    BondingStrategy ActiveStrategy,
    bool SameRouterDetected,
    string? SharedGateway,
    double CombinedDownloadMbps,
    double CombinedUploadMbps,
    IReadOnlyList<AdapterTelemetry> Adapters
);

public sealed class ActiveNicEndpoint
{
    public required string Id { get; init; }
    public required string Name { get; init; }
    public required IPAddress LocalIp { get; init; }
    public required string Gateway { get; init; }
    public required long LinkSpeedMbps { get; init; }
    public int Priority { get; set; } = 1;
    public int Weight { get; set; } = 50;
    public double CurrentLoadMbps { get; set; }
    public double LatencyMs { get; set; } = 1.5;
    public bool IsHealthy { get; set; } = true;
    public long ActiveFlows;
}
