using EtherBond.Core.Engine;
using EtherBond.Core.Models;
using EtherBond.Service;

var builder = Host.CreateApplicationBuilder(args);

builder.Services.AddWindowsService(options =>
{
    options.ServiceName = "EtherBondService";
});

builder.Services.Configure<BondConfig>(builder.Configuration.GetSection("EtherBond"));
builder.Services.AddSingleton<TrafficDistributionEngine>();
builder.Services.AddSingleton<MultiPathProxyServer>();
builder.Services.AddHostedService<BondingWorker>();

var host = builder.Build();
host.Run();
