# EtherBond — Windows Multi-Ethernet Link Bonding Service

**Version:** `1.00.00`  
**Creator:** [FourgeAI LABS](https://github.com/fourgeailabs)  
**License:** FourgeAI Labs Proprietary Software License v1.0 (see `LICENSE`)

---

## Overview

**EtherBond** is a native Windows networking service and real-time system tray application that aggregates all available physical Ethernet interfaces into one high-throughput logical pool—**even when multiple Ethernet cables are connected to the same consumer or prosumer router**.

Standard Windows networking binds outbound traffic to whichever single NIC has the lowest interface metric, leaving secondary Ethernet ports idle. EtherBond solves this at the service level so Windows boots directly into balanced, redundant multi-Ethernet throughput with zero manual intervention.

### Key Capabilities

- **True Same-Router Multi-Ethernet Aggregation**:
  - Automatically detects multiple physical Ethernet adapters sharing the same upstream router gateway (e.g., `192.168.1.104` and `192.168.1.105` on gateway `192.168.1.1`).
  - Equalizes Windows IP interface metrics (`Set-NetIPInterface`), enables Receive Side Scaling (`RSS`), and enables **SMB Multichannel** for immediate multi-link LAN/NAS transfers.
  - Runs an integrated **Multi-Path Flow-Striping Proxy (`SOCKS5 / HTTP CONNECT`)** that explicitly binds outbound TCP/UDP sockets (`Socket.Bind(new IPEndPoint(nicIp, 0))`) across each physical Ethernet adapter's distinct DHCP/static IP using Weighted Least-Loaded, Round-Robin, Priority-Tiered, or Latency-Aware scheduling.
  - Supports **Switch-Independent NIC Teaming (LBFO/SET)** on supported Windows Pro/Server adapters and optional **UDP Packet-Level Relay Striping** for single-TCP-stream WAN aggregation.
- **Boot-Start Windows Service (`EtherBondService`)**:
  - Built on .NET 8 `Microsoft.Extensions.Hosting.WindowsServices`.
  - Runs under `NT AUTHORITY\SYSTEM` with `Automatic` startup type and automatic crash recovery (`sc.exe failure`).
  - Streams sub-second per-NIC and combined upload/download telemetry to the System Tray app over a local Named Pipe (`\\.\pipe\EtherBondServicePipe`).
- **Real-Time System Tray Monitor & Configuration Dashboard**:
  - Live-rendered taskbar tray icon showing real-time combined upload and download meters.
  - Interactive flyout popover and full configuration console to prioritize specific Ethernet adapters, adjust per-NIC weights, configure per-app/port connection rules, and inspect historical network usage logs with CSV export.
- **Automatic Sub-Second Failover**:
  - Continuously monitors adapter link state, gateway RTT, and packet loss. If any Ethernet cable is unplugged or degrades, active flows seamlessly drain and shift to surviving interfaces.

---

## Repository Structure

```text
├── windows-app/
│   ├── EtherBond.sln                           # .NET 8 Visual Studio / CLI Solution
│   ├── EtherBond.Core/                         # Shared models, traffic distributor, IPC & config
│   │   ├── EtherBond.Core.csproj
│   │   ├── Models/BondConfig.cs
│   │   └── Engine/TrafficDistributionEngine.cs
│   ├── EtherBond.Service/                      # Boot-start Windows Service (LocalSystem)
│   │   ├── EtherBond.Service.csproj
│   │   ├── Program.cs
│   │   ├── BondingWorker.cs
│   │   ├── MultiPathProxyServer.cs
│   │   └── appsettings.json
│   ├── EtherBond.Tray/                         # Native Windows System Tray + Real-Time Speed Icon
│   │   ├── EtherBond.Tray.csproj
│   │   ├── Program.cs
│   │   └── TrayApplicationContext.cs
│   └── scripts/
│       ├── install-service.ps1                 # Installs & starts EtherBondService at boot
│       └── uninstall-service.ps1               # Cleanly stops & removes Windows Service
├── src/                                        # Interactive Web Control Center, Simulator & Bundle Exporter
├── .github/workflows/build-windows.yml         # Automated GitHub Actions Windows Release Build
├── LICENSE                                     # FourgeAI Labs Proprietary Software License v1.0
└── README.md
```

---

## Building & Installing on Windows 10 / 11

### Prerequisites
- Windows 10 (21H2+) or Windows 11 (x64)
- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- Administrator privileges (required to register the Windows Service and equalize adapter metrics)

### Build from Source

```powershell
cd windows-app
dotnet publish EtherBond.Service/EtherBond.Service.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o ./publish/Service
dotnet publish EtherBond.Tray/EtherBond.Tray.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o ./publish/Tray
```

### Install as Boot-Start Windows Service

Run PowerShell **as Administrator**:

```powershell
.\windows-app\scripts\install-service.ps1
```

This registers `EtherBondService` with `StartupType = Automatic`, configures automatic restart on failure, applies equalized Ethernet metrics + SMB Multichannel, and registers `EtherBond.Tray.exe` to start automatically at user sign-in.

---

## Recent Updates & Changelog

### Version 1.00.00 (December 2026) — Initial Release
- Launched the **EtherBond** Windows multi-Ethernet bonding service and system tray suite.
- Implemented the **Core Traffic Distribution Engine** supporting same-router multi-NIC socket binding, priority-weighted flow balancing, spillover saturation routing, and automatic failover.
- Created the **Windows Service (`EtherBondService`)** with automatic boot startup, Named Pipe telemetry streaming, and PowerShell installer scripts.
- Built the **Real-Time System Tray Monitor & Configuration Dashboard** featuring live combined upload/download charts, adapter prioritization, per-app connection routing rules, historical usage logs with CSV export, What's New accordion history, and About/License viewer.

---

## License

Copyright © 2026 FourgeAI Labs / FourgeMan. All Rights Reserved.  
Distributed under the **FourgeAI Labs Proprietary Software License (Version 1.0)**. See the `LICENSE` file for full terms.
