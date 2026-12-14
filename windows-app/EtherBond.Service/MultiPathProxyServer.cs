using System.Net;
using System.Net.Sockets;
using EtherBond.Core.Engine;
using EtherBond.Core.Models;
using Microsoft.Extensions.Options;

namespace EtherBond.Service;

/// <summary>
/// High-performance local SOCKS5 multi-path bonding proxy.
/// Explicitly binds every outbound TCP socket to a distinct physical Ethernet NIC IP
/// (even when all NICs connect to the same router subnet) so concurrent streams
/// combine the full aggregate bandwidth of all Ethernet interfaces.
/// </summary>
public sealed class MultiPathProxyServer
{
    private readonly TrafficDistributionEngine _engine;
    private readonly IOptionsMonitor<BondConfig> _config;
    private readonly ILogger<MultiPathProxyServer> _logger;

    public MultiPathProxyServer(
        TrafficDistributionEngine engine,
        IOptionsMonitor<BondConfig> config,
        ILogger<MultiPathProxyServer> logger)
    {
        _engine = engine;
        _config = config;
        _logger = logger;
    }

    public async Task StartAsync(int listenPort, CancellationToken ct)
    {
        var listener = new TcpListener(IPAddress.Loopback, listenPort);
        listener.Start();
        _logger.LogInformation("Multi-Path Flow Striping Proxy listening on 127.0.0.1:{Port}", listenPort);

        try
        {
            while (!ct.IsCancellationRequested)
            {
                var client = await listener.AcceptTcpClientAsync(ct);
                _ = Task.Run(() => HandleSocks5ClientAsync(client, ct), ct);
            }
        }
        finally
        {
            listener.Stop();
        }
    }

    private async Task HandleSocks5ClientAsync(TcpClient client, CancellationToken ct)
    {
        using (client)
        {
            client.NoDelay = true;
            await using var clientStream = client.GetStream();

            // 1. SOCKS5 Greeting
            var header = new byte[2];
            if (await clientStream.ReadAsync(header, ct) < 2 || header[0] != 0x05)
                return;

            var methods = new byte[header[1]];
            await clientStream.ReadExactlyAsync(methods, ct);
            await clientStream.WriteAsync(new byte[] { 0x05, 0x00 }, ct); // No auth

            // 2. SOCKS5 Connect Request
            var req = new byte[4];
            await clientStream.ReadExactlyAsync(req, ct);
            if (req[1] != 0x01) return; // CONNECT only

            string destHost;
            if (req[3] == 0x01) // IPv4
            {
                var addr = new byte[4];
                await clientStream.ReadExactlyAsync(addr, ct);
                destHost = new IPAddress(addr).ToString();
            }
            else if (req[3] == 0x03) // Domain
            {
                var lenBuf = new byte[1];
                await clientStream.ReadExactlyAsync(lenBuf, ct);
                var hostBuf = new byte[lenBuf[0]];
                await clientStream.ReadExactlyAsync(hostBuf, ct);
                destHost = System.Text.Encoding.ASCII.GetString(hostBuf);
            }
            else return;

            var portBuf = new byte[2];
            await clientStream.ReadExactlyAsync(portBuf, ct);
            int destPort = (portBuf[0] << 8) | portBuf[1];

            // 3. Select optimal Ethernet NIC via core TrafficDistributionEngine
            var endpoint = _engine.SelectNextEndpoint(_config.CurrentValue.Strategy);
            if (endpoint is null) return;

            // 4. Bind outbound socket explicitly to the chosen Ethernet NIC IP (same-router multi-NIC)
            using var outboundSocket = new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp)
            {
                NoDelay = true
            };
            outboundSocket.Bind(new IPEndPoint(endpoint.LocalIp, 0));

            Interlocked.Increment(ref endpoint.ActiveFlows);
            try
            {
                await outboundSocket.ConnectAsync(destHost, destPort, ct);
                await clientStream.WriteAsync(new byte[] { 0x05, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0 }, ct);

                await using var remoteStream = new NetworkStream(outboundSocket, ownsSocket: false);
                var up = clientStream.CopyToAsync(remoteStream, 65536, ct);
                var down = remoteStream.CopyToAsync(clientStream, 65536, ct);
                await Task.WhenAny(up, down);
            }
            finally
            {
                Interlocked.Decrement(ref endpoint.ActiveFlows);
            }
        }
    }
}
