using System.Diagnostics;
using System.Drawing;
using System.IO.Pipes;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using EtherBond.Core.Models;

namespace EtherBond.Tray;

/// <summary>
/// Native Windows System Tray application that connects to EtherBondService over Named Pipes,
/// dynamically renders a real-time dual-bar Download/Upload speed meter directly on the taskbar icon,
/// displays live combined throughput tooltips, and opens the full EtherBond configuration dashboard.
/// </summary>
public sealed class TrayApplicationContext : ApplicationContext
{
    private const string PipeName = "EtherBondServicePipe";
    private readonly NotifyIcon _trayIcon;
    private readonly CancellationTokenSource _cts = new();
    private readonly ToolStripMenuItem _statusMenuItem;
    private readonly ToolStripMenuItem _downMenuItem;
    private readonly ToolStripMenuItem _upMenuItem;
    private readonly ToolStripMenuItem _topologyMenuItem;

    [DllImport("user32.dll", CharSet = CharSet.Auto)]
    private static extern bool DestroyIcon(IntPtr handle);

    public TrayApplicationContext()
    {
        _statusMenuItem = new ToolStripMenuItem("Service: Connecting...") { Enabled = false };
        _downMenuItem = new ToolStripMenuItem("Combined Download: 0.0 Mbps") { Enabled = false };
        _upMenuItem = new ToolStripMenuItem("Combined Upload: 0.0 Mbps") { Enabled = false };
        _topologyMenuItem = new ToolStripMenuItem("Topology: Scanning Ethernet NICs...") { Enabled = false };

        var contextMenu = new ContextMenuStrip();
        contextMenu.Items.Add(_statusMenuItem);
        contextMenu.Items.Add(_downMenuItem);
        contextMenu.Items.Add(_upMenuItem);
        contextMenu.Items.Add(_topologyMenuItem);
        contextMenu.Items.Add(new ToolStripSeparator());
        contextMenu.Items.Add("Open Configuration Dashboard", null, (_, _) => OpenDashboard());
        contextMenu.Items.Add("Restart EtherBond Service", null, (_, _) => RestartService());
        contextMenu.Items.Add(new ToolStripSeparator());
        contextMenu.Items.Add("About FourgeAI LABS", null, (_, _) =>
            Process.Start(new ProcessStartInfo("https://github.com/fourgeailabs") { UseShellExecute = true }));
        contextMenu.Items.Add("Exit Tray Monitor", null, (_, _) => ExitApplication());

        _trayIcon = new NotifyIcon
        {
            Icon = RenderSpeedIcon(0, 0, 2000),
            Text = "EtherBond v1.02.00 — Connecting to service...",
            ContextMenuStrip = contextMenu,
            Visible = true
        };

        _trayIcon.DoubleClick += (_, _) => OpenDashboard();

        _ = Task.Run(() => ListenToServicePipeAsync(_cts.Token));
    }

    private async Task ListenToServicePipeAsync(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested)
        {
            try
            {
                await using var pipe = new NamedPipeClientStream(".", PipeName, PipeDirection.In, PipeOptions.Asynchronous);
                await pipe.ConnectAsync(3000, ct);
                using var reader = new StreamReader(pipe, Encoding.UTF8);

                while (pipe.IsConnected && !ct.IsCancellationRequested)
                {
                    var line = await reader.ReadLineAsync(ct);
                    if (string.IsNullOrWhiteSpace(line)) continue;

                    var snap = JsonSerializer.Deserialize<TelemetrySnapshot>(line);
                    if (snap is not null)
                    {
                        UpdateTrayUi(snap);
                    }
                }
            }
            catch (OperationCanceledException)
            {
                break;
            }
            catch
            {
                await Task.Delay(1500, ct);
            }
        }
    }

    private void UpdateTrayUi(TelemetrySnapshot snap)
    {
        double maxCapacity = Math.Max(1000, snap.Adapters.Where(a => a.IsUp).Sum(a => a.LinkSpeedMbps));
        var nextIcon = RenderSpeedIcon(snap.CombinedDownloadMbps, snap.CombinedUploadMbps, maxCapacity);
        var prevIcon = _trayIcon.Icon;

        _trayIcon.Icon = nextIcon;
        if (prevIcon is not null)
        {
            DestroyIcon(prevIcon.Handle);
            prevIcon.Dispose();
        }

        var activeAdapters = snap.Adapters.Where(a => a.IsUp).ToList();
        var activeMedia = string.Join("/", activeAdapters.Select(a => a.Medium.ToString()).Distinct());
        string tooltip = $"EtherBond ({activeAdapters.Count}: {activeMedia})\n↓ {snap.CombinedDownloadMbps:F1} | ↑ {snap.CombinedUploadMbps:F1} Mbps";
        _trayIcon.Text = tooltip.Length > 63 ? tooltip[..63] : tooltip;

        _statusMenuItem.Text = $"Service: {snap.ServiceStatus} ({snap.ActiveStrategy})";
        _downMenuItem.Text = $"Combined Download: {snap.CombinedDownloadMbps:F1} Mbps";
        _upMenuItem.Text = $"Combined Upload: {snap.CombinedUploadMbps:F1} Mbps";
        _topologyMenuItem.Text = snap.SameRouterDetected
            ? $"All-Media Bond ({activeMedia}) · Shared GW {snap.SharedGateway}"
            : $"Active Network Links ({activeAdapters.Count}): {activeMedia}";
    }

    /// <summary>
    /// Draws a crisp 16x16 live taskbar icon featuring a blue Download bar (left)
    /// and emerald Upload bar (right) scaled to aggregate Ethernet link capacity.
    /// </summary>
    private static Icon RenderSpeedIcon(double downMbps, double upMbps, double capacityMbps)
    {
        using var bmp = new Bitmap(16, 16);
        using var g = Graphics.FromImage(bmp);
        g.Clear(Color.FromArgb(15, 23, 42));

        using var borderPen = new Pen(Color.FromArgb(51, 65, 85), 1);
        g.DrawRectangle(borderPen, 0, 0, 15, 15);

        int downHeight = Math.Clamp((int)Math.Round((downMbps / capacityMbps) * 12), 1, 12);
        int upHeight = Math.Clamp((int)Math.Round((upMbps / capacityMbps) * 12), 1, 12);

        using var downBrush = new SolidBrush(Color.FromArgb(56, 189, 248)); // Sky Blue = Download
        using var upBrush = new SolidBrush(Color.FromArgb(34, 197, 94));    // Emerald = Upload

        g.FillRectangle(downBrush, 2, 14 - downHeight, 5, downHeight);
        g.FillRectangle(upBrush, 9, 14 - upHeight, 5, upHeight);

        return Icon.FromHandle(bmp.GetHicon());
    }

    private static void OpenDashboard()
    {
        Process.Start(new ProcessStartInfo("http://localhost:3000") { UseShellExecute = true });
    }

    private static void RestartService()
    {
        Process.Start(new ProcessStartInfo("powershell.exe", "-Command \"Restart-Service -Name EtherBondService -Force\"")
        {
            Verb = "runas",
            UseShellExecute = true,
            CreateNoWindow = true
        });
    }

    private void ExitApplication()
    {
        _cts.Cancel();
        _trayIcon.Visible = false;
        _trayIcon.Dispose();
        ExitThread();
    }
}
