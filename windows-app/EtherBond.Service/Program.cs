using System.Net;
using System.Net.NetworkInformation;
using EtherBond.Core.Engine;
using EtherBond.Core.Models;
using EtherBond.Service;

var webRootPath = Path.Combine(AppContext.BaseDirectory, "wwwroot");

var builder = WebApplication.CreateBuilder(new WebApplicationOptions
{
    Args = args,
    ContentRootPath = AppContext.BaseDirectory,
    WebRootPath = webRootPath
});

builder.Services.AddWindowsService(options =>
{
    options.ServiceName = "EtherBondService";
});

// Defence in depth: a failure inside the bonding worker must never take the
// whole host down with it. In .NET 8 the default BackgroundService exception
// behaviour is StopHost, so one escaped worker exception used to kill Kestrel
// as well and http://localhost:3000 refused every connection even though the
// real fault was in bonding, not in the dashboard. The worker logs its own
// failures loudly, so ignoring the exception here does not hide it.
builder.Services.Configure<HostOptions>(options =>
{
    options.BackgroundServiceExceptionBehavior = BackgroundServiceExceptionBehavior.Ignore;
});

builder.Services.Configure<BondConfig>(builder.Configuration.GetSection("EtherBond"));
builder.Services.AddSingleton<TrafficDistributionEngine>();
builder.Services.AddSingleton<MultiPathProxyServer>();
builder.Services.AddSingleton<BondingWorker>();
builder.Services.AddHostedService(sp => sp.GetRequiredService<BondingWorker>());

var dashboardPort = Math.Clamp(
    builder.Configuration.GetValue<int?>("EtherBond:DashboardPort") ?? 3000,
    1024,
    65535);

// Bind strictly to local loopback (IPv4 + IPv6) so http://localhost:3000 and http://127.0.0.1:3000
// work seamlessly on Windows without exposing the dashboard to external LAN/WAN interfaces.
// The IPv6 listener is only registered when an IPv6 loopback address actually
// exists on this machine: Kestrel Listen calls only record options and do not
// bind until the host starts, so a try/catch around Listen cannot catch a bind
// failure. On a host with IPv6 disabled, attempting to bind ::1 would fail the
// entire host startup, including the IPv4 dashboard. Checking for a real ::1
// unicast address first avoids that startup killer.
var hasIPv6Loopback = false;
try
{
    hasIPv6Loopback = NetworkInterface.GetAllNetworkInterfaces()
        .Any(ni => ni.GetIPProperties().UnicastAddresses
            .Any(ua => ua.Address.Equals(IPAddress.IPv6Loopback)));
}
catch
{
    hasIPv6Loopback = false;
}

builder.WebHost.ConfigureKestrel(kestrel =>
{
    kestrel.Listen(IPAddress.Loopback, dashboardPort);
    if (hasIPv6Loopback)
    {
        kestrel.Listen(IPAddress.IPv6Loopback, dashboardPort);
    }
});

var app = builder.Build();

app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["Referrer-Policy"] = "no-referrer";
    await next();
});

// Local read-only health & real-time telemetry endpoints for the embedded Web Dashboard
app.MapGet("/api/health", (BondingWorker worker) => Results.Ok(new
{
    status = "ok",
    service = "EtherBondService",
    version = "1.03.00",
    dashboardPort,
    hasTelemetry = worker.LatestSnapshot is not null
}));

app.MapGet("/api/telemetry", (BondingWorker worker) =>
{
    var snapshot = worker.LatestSnapshot;
    if (snapshot is null)
    {
        return Results.Ok(new
        {
            TimestampUtc = DateTimeOffset.UtcNow,
            ServiceStatus = "Starting",
            ActiveStrategy = BondingStrategy.SameRouterMultiPath.ToString(),
            SameRouterDetected = false,
            SharedGateway = (string?)null,
            CombinedDownloadMbps = 0.0,
            CombinedUploadMbps = 0.0,
            Adapters = Array.Empty<AdapterTelemetry>()
        });
    }

    return Results.Ok(snapshot);
});

var indexHtmlPath = Path.Combine(webRootPath, "index.html");
if (Directory.Exists(webRootPath) && File.Exists(indexHtmlPath))
{
    app.UseDefaultFiles();
    app.UseStaticFiles();
    app.MapFallbackToFile("index.html");
}
else
{
    app.MapGet("/", (BondingWorker worker) =>
    {
        var snap = worker.LatestSnapshot;
        var down = snap?.CombinedDownloadMbps ?? 0;
        var up = snap?.CombinedUploadMbps ?? 0;
        var count = snap?.Adapters.Count(a => a.IsUp) ?? 0;
        var html = $$"""
            <!doctype html>
            <html lang="en">
            <head>
              <meta charset="utf-8" />
              <title>EtherBond v1.03.00: Local Service Status</title>
              <meta http-equiv="refresh" content="2" />
              <style>
                body { font-family: Segoe UI, system-ui, sans-serif; background: #0b0f17; color: #e2e8f0; margin: 0; padding: 40px; }
                .card { max-width: 640px; margin: 0 auto; background: #111827; border: 1px solid #1e293b; border-radius: 12px; padding: 28px; }
                h1 { margin-top: 0; font-size: 20px; }
                .metric { font-family: Consolas, monospace; font-size: 24px; color: #38bdf8; margin: 12px 0; }
                p { color: #94a3b8; font-size: 14px; line-height: 1.5; }
              </style>
            </head>
            <body>
              <div class="card">
                <h1>EtherBond Windows Service v1.03.00 is Running</h1>
                <div class="metric">&darr; {{down:F1}} Mbps &nbsp;|&nbsp; &uarr; {{up:F1}} Mbps ({{count}} active links)</div>
                <p>The embedded web dashboard static bundle (<code>wwwroot/index.html</code>) was not found in this build folder. Rebuild using <code>build-installer.ps1</code> or GitHub Actions to include the full interactive UI.</p>
                <p>Created by FourgeAI LABS</p>
              </div>
            </body>
            </html>
            """;
        return Results.Content(html, "text/html; charset=utf-8");
    });
}

app.Run();
