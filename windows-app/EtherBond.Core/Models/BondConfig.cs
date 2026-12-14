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

public enum AdapterMedium
{
    Ethernet,
    WiFi,
    Usb,
    Bluetooth
}

public sealed class MediaFilterConfig
{
    public bool Ethernet { get; set; } = true;
    public bool WiFi { get; set; } = true;
    public bool Usb { get; set; } = true;
    public bool Bluetooth { get; set; } = true;

    public bool IsAllowed(AdapterMedium medium) => medium switch
    {
        AdapterMedium.Ethernet => Ethernet,
        AdapterMedium.WiFi => WiFi,
        AdapterMedium.Usb => Usb,
        AdapterMedium.Bluetooth => Bluetooth,
        _ => true
    };
}

public sealed class AdapterRuleConfig
{
    public string InterfaceId { get; set; } = string.Empty;
    public string Alias { get; set; } = string.Empty;
    public AdapterMedium Medium { get; set; } = AdapterMedium.Ethernet;
    public bool Enabled { get; set; } = true;
    public int Priority { get; set; } = 1; // 1 = Highest
    public int Weight { get; set; } = 40;  // 1..100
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
    public string Version { get; set; } = "1.03.00";
    public BondingStrategy Strategy { get; set; } = BondingStrategy.SameRouterMultiPath;
    public MediaFilterConfig EnabledMedia { get; set; } = new();
    public int DashboardPort { get; set; } = 3000;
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
    AdapterMedium Medium,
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
    public required AdapterMedium Medium { get; init; }
    public required IPAddress LocalIp { get; set; }
    public required string Gateway { get; set; }
    public required long LinkSpeedMbps { get; set; }
    public int Priority { get; set; } = 1;
    public int Weight { get; set; } = 40;
    public double CurrentLoadMbps { get; set; }
    public double LatencyMs { get; set; } = 1.5;
    public bool IsHealthy { get; set; } = true;
    public int ConsecutiveHealthFailures { get; set; }
    public int ConsecutiveHealthSuccesses { get; set; }
    public long ActiveFlows;

    public double EffectivePayloadMbps => LinkSpeedMbps * Medium switch
    {
        AdapterMedium.Ethernet => 0.94,
        AdapterMedium.WiFi => 0.72,
        AdapterMedium.Usb => 0.85,
        AdapterMedium.Bluetooth => 0.70,
        _ => 0.85
    };
}
