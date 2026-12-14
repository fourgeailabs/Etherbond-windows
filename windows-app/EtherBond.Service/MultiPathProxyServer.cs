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
        string destHost = string.Empty;
        int destPort = 0;
        try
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
                else if (req[3] == 0x04) // IPv6
                {
                    var addr = new byte[16];
                    await clientStream.ReadExactlyAsync(addr, ct);
                    destHost = new IPAddress(addr).ToString();
                }
                else return;

                var portBuf = new byte[2];
                await clientStream.ReadExactlyAsync(portBuf, ct);
                destPort = (portBuf[0] << 8) | portBuf[1];

                // 3. Connect via the core TrafficDistributionEngine pick. If binding or
                // connecting on that adapter fails, retry once on the next best healthy
                // adapter before giving up, so a stale or dying link does not silently
                // kill the client connection.
                string? failedAdapterId = null;
                bool connected = false;
                for (int attempt = 0; attempt < 2 && !connected; attempt++)
                {
                    var endpoint = _engine.SelectNextEndpoint(
                        _config.CurrentValue.Strategy,
                        excludeAdapterId: failedAdapterId);
                    if (endpoint is null)
                        break;

                    // 4. Bind outbound socket explicitly to the chosen NIC IP (same-router multi-NIC)
                    using var outboundSocket = new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp)
                    {
                        NoDelay = true
                    };

                    Interlocked.Increment(ref endpoint.ActiveFlows);
                    bool relayStarted = false;
                    try
                    {
                        outboundSocket.Bind(new IPEndPoint(endpoint.LocalIp, 0));

                        using var connectTimeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
                        connectTimeout.CancelAfter(TimeSpan.FromSeconds(10));
                        await outboundSocket.ConnectAsync(destHost, destPort, connectTimeout.Token);
                        connected = true;

                        await clientStream.WriteAsync(new byte[] { 0x05, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0 }, ct);
                        relayStarted = true;

                        await using var remoteStream = new NetworkStream(outboundSocket, ownsSocket: false);
                        var up = clientStream.CopyToAsync(remoteStream, 65536, ct);
                        var down = remoteStream.CopyToAsync(clientStream, 65536, ct);
                        await Task.WhenAny(up, down);
                    }
                    catch (Exception ex) when (!ct.IsCancellationRequested && !relayStarted)
                    {
                        failedAdapterId = endpoint.Id;
                        _logger.LogWarning(ex,
                            "SOCKS5 connect to {DestHost}:{DestPort} via adapter {Adapter} ({LocalIp}) failed on attempt {Attempt}.",
                            destHost, destPort, endpoint.Name, endpoint.LocalIp, attempt + 1);
                    }
                    finally
                    {
                        Interlocked.Decrement(ref endpoint.ActiveFlows);
                    }
                }

                if (!connected)
                {
                    // Tell the client the destination is unreachable instead of
                    // closing the socket with no reply at all.
                    try
                    {
                        await clientStream.WriteAsync(new byte[] { 0x05, 0x05, 0x00, 0x01, 0, 0, 0, 0, 0, 0 }, ct);
                    }
                    catch
                    {
                        // Client already gone; nothing more to report to it.
                    }
                }
            }
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            // Service is shutting down; in-flight client connections end quietly.
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex,
                "SOCKS5 client session failed (destination {DestHost}:{DestPort}).",
                destHost, destPort);
        }
    }
}
