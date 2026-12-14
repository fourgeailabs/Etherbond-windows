# EtherBond — Windows All-Network Link Bonding Service

**Version:** `1.03.00`  
**Creator:** [FourgeAI LABS](https://github.com/fourgeailabs)  
**License:** FourgeAI Labs Proprietary Software License v1.0 (see `LICENSE`)

---

## Overview

**EtherBond** is a native Windows networking service and real-time system tray application that aggregates **all available network connections** into one high-throughput logical pool—combining **Ethernet, Wi-Fi (802.11ax/6E), USB (RNDIS / USB-C Tethering & Dongles), and Bluetooth PAN** simultaneously, **even when multiple adapters connect to the same upstream router**.

Standard Windows networking binds outbound traffic to whichever single interface has the lowest metric, leaving additional Ethernet ports, Wi-Fi radios, USB tethers, and Bluetooth links idle. EtherBond solves this at the boot-service level so Windows automatically balances flows across every connected interface with sub-second failover.

### Key Capabilities

- **One-Click Windows Setup Installer (`.exe`) & Built-In Local Web Dashboard**:
  - Compiled automatically on GitHub Actions using **Node.js 20 + .NET 8 + Inno Setup 6** (`EtherBond-Setup-v1.03.00-x64.exe`).
  - Bundles the compiled React Web Dashboard directly inside `EtherBondService` (`wwwroot/`), hosted locally on **`http://localhost:3000`** (loopback IPv4 `127.0.0.1` + IPv6 `[::1]`) with live `/api/telemetry` — zero Node.js required on the end user's PC!
  - Double-click setup wizard automatically handles UAC elevation, stops older versions for seamless upgrades, installs and starts `EtherBondService` at system boot, equalizes all network metrics, launches the System Tray monitor, and registers a clean **Add/Remove Programs** uninstaller.
- **All-Network Multi-Interface Aggregation (Ethernet, Wi-Fi, USB, Bluetooth)**:
  - Automatically classifies and bonds wired Ethernet (`802.3`), Wi-Fi (`802.11`), USB Tethering / USB-C LAN dongles (`RNDIS` / `NCM`), and Bluetooth Personal Area Network (`PAN`) interfaces while filtering out virtual/loopback stubs.
  - Combines links sharing the same router gateway (e.g., Ethernet 1 + Ethernet 2 + Wi-Fi 6E on `192.168.1.1`) alongside independent cellular/mobile gateways (e.g., USB 5G Tether on `172.20.10.1` + Bluetooth PAN on `192.168.44.1`).
  - Equalizes Windows IP interface metrics (`Set-NetIPInterface`), enables Receive Side Scaling (`RSS`), and enables **SMB Multichannel** for wired transfers.
  - Runs an integrated **Multi-Path Flow-Striping Proxy (`SOCKS5`)** that explicitly binds outbound TCP/UDP sockets (`Socket.Bind(new IPEndPoint(nicIp, 0))`) across each physical adapter's IP using medium-aware priority, weight, saturation spillover, and latency scoring.
- **Boot-Start Windows Service (`EtherBondService`)**:
  - Built on .NET 8 `Microsoft.Extensions.Hosting.WindowsServices`.
  - Runs under `NT AUTHORITY\SYSTEM` with `Automatic` startup type and automatic crash recovery (`sc.exe failure`).
  - Streams sub-second per-adapter and combined upload/download telemetry to the System Tray app over a local Named Pipe (`\\.\pipe\EtherBondServicePipe`).
- **Real-Time System Tray Monitor & Configuration Dashboard**:
  - Live-rendered taskbar tray icon showing real-time combined upload and download meters across all active media.
  - Interactive flyout popover and full configuration console to toggle connection media classes (Ethernet / Wi-Fi / USB / Bluetooth), prioritize specific adapters, set per-app/port connection rules, and inspect historical network usage logs with CSV export.

---

## Easy End-User Installation (Windows 10 / 11 x64)

1. Go to the **Releases** page on GitHub.
2. Download **`EtherBond-Setup-v1.03.00-x64.exe`**.
3. Double-click the installer and click **Next → Install** (Administrator prompt included).
4. EtherBond automatically registers `EtherBondService` for automatic boot startup, starts the embedded local Web Dashboard at **`http://localhost:3000`**, equalizes all connected Ethernet, Wi-Fi, USB, and Bluetooth links, and launches the live **System Tray** speed monitor.

---

## Building the Windows `.exe` Installer via GitHub Actions

GitHub Actions (`.github/workflows/build-windows.yml`) automatically compiles the embedded Web Dashboard (`dist/` → `Service/wwwroot/`), standalone `EtherBond-Setup-v<version>-x64.exe` installer, portable `.zip` archive, and `SHA256SUMS.txt` on `windows-latest` using Node.js 20 + .NET 8 + Inno Setup 6.

### Option 1 — One-Command Build & Publish via GitHub CLI (`gh`)

```bash
gh workflow run build-windows.yml -f version=1.03.00 -f create_release=true
```

### Option 2 — Tag & Push to Automatically Publish a GitHub Release

```bash
git tag v1.03.00 && git push origin v1.03.00
```

### Option 3 — Build Locally on Windows (PowerShell)

```powershell
.\windows-app\scripts\build-installer.ps1 -Version 1.03.00
```

Outputs are generated in `dist-windows/`:
- `EtherBond-Setup-v1.03.00-x64.exe` (One-click Windows Setup Wizard with embedded Web Dashboard)
- `EtherBond-v1.03.00-win-x64-portable.zip` (Self-contained portable binaries + embedded `wwwroot/` + scripts)
- `SHA256SUMS.txt` (SHA-256 verification hashes)

---

## Repository Structure

```text
├── .github/workflows/
│   └── build-windows.yml                       # Automated GitHub Actions .exe Installer & Release Pipeline
├── windows-app/
│   ├── EtherBond.sln                           # .NET 8 Visual Studio / CLI Solution
│   ├── EtherBond.Core/                         # Shared models, all-media traffic distributor & config
│   ├── EtherBond.Service/                      # Boot-start Windows Service (LocalSystem)
│   ├── EtherBond.Tray/                         # Native Windows System Tray + Real-Time Speed Icon
│   ├── installer/
│   │   └── EtherBondSetup.iss                  # Inno Setup 6 One-Click Windows Installer Script
│   └── scripts/
│       ├── build-installer.ps1                 # Unified CI & local Setup .exe builder
│       ├── install-service.ps1                 # Registers & starts EtherBondService at boot
│       └── uninstall-service.ps1               # Cleanly stops, removes service & restores metrics
├── src/                                        # Interactive Web Control Center, Simulator & Bundle Exporter
├── LICENSE                                     # FourgeAI Labs Proprietary Software License v1.0
└── README.md
```

---

## Recent Updates & Changelog

### Version 1.03.00 (December 2026) — Embedded Local Web Dashboard Server (localhost:3000)
- Fixed `ERR_CONNECTION_REFUSED` when launching the web dashboard from the Windows System Tray by embedding an ASP.NET Core Kestrel HTTP server directly inside `EtherBondService` (`Microsoft.NET.Sdk.Web`).
- Configured loopback-only binding on both IPv4 (`127.0.0.1:3000`) and IPv6 (`[::1]:3000`) so Microsoft Edge, Chrome, and Firefox load `http://localhost:3000` immediately with no external network exposure.
- Updated `build-installer.ps1` and `.github/workflows/build-windows.yml` to compile the React dashboard (`npm run build`) and bundle `dist/` into `Service/wwwroot/` inside the `.exe` installer.
- Added `/api/health` and `/api/telemetry` endpoints on `EtherBondService` so the installed dashboard automatically streams live throughput from the PC's real Ethernet, Wi-Fi, USB, and Bluetooth adapters.

### Version 1.02.00 (December 2026) — One-Click Windows Setup (.exe) & GitHub Release Builder
- Added **Inno Setup 6** installer script (`windows-app/installer/EtherBondSetup.iss`) compiling a standalone UAC-elevated Windows Setup wizard (`EtherBond-Setup-v1.02.00-x64.exe`) with automatic service installation, in-place upgrade handling, and Add/Remove Programs uninstaller support.
- Upgraded `.github/workflows/build-windows.yml` so running `gh workflow run build-windows.yml -f version=1.02.00 -f create_release=true` or pushing a `v*` tag compiles and publishes the `.exe` installer, portable `.zip`, and `SHA256SUMS.txt` directly to GitHub Releases.
- Added `windows-app/scripts/build-installer.ps1` for unified local & CI builds and updated `uninstall-service.ps1` to restore automatic Windows interface metrics across all Ethernet, Wi-Fi, USB, and Bluetooth adapters.
- Added copyable GitHub Actions & local `.exe` build commands directly in **Service & Export** along with inspectable `build-windows.yml` and `EtherBondSetup.iss` source tabs.

### Version 1.01.00 (December 2026) — All-Network Aggregation Update
- Expanded the core Windows traffic distribution engine (`TrafficDistributionEngine.cs`) to automatically discover, classify, and combine **all available network connections**: **Ethernet, Wi-Fi (802.11ax/6E), USB (RNDIS / Tethering & Dongles), and Bluetooth PAN**.
- Added medium-aware payload efficiency modeling and global **Connection Media Pool** toggles (Ethernet, Wi-Fi, USB, Bluetooth) across both the dashboard and Windows `appsettings.json`.
- Updated `BondingWorker.cs`, `TrayApplicationContext.cs`, and `install-service.ps1` to equalize interface metrics and display live multi-medium telemetry in the Windows System Tray.

### Version 1.00.00 (December 2026) — Initial Release
- Launched the **EtherBond** Windows multi-Ethernet bonding service and system tray suite.
- Implemented the **Core Traffic Distribution Engine** supporting same-router multi-NIC socket binding, priority-weighted flow balancing, spillover saturation routing, and automatic failover.
- Created the **Windows Service (`EtherBondService`)** with automatic boot startup, Named Pipe telemetry streaming, and PowerShell installer scripts.
- Built the **Real-Time System Tray Monitor & Configuration Dashboard** featuring live combined upload/download charts, adapter prioritization, per-app connection routing rules, historical usage logs with CSV export, What's New accordion history, and About/License viewer.

---

## License

Copyright © 2026 FourgeAI Labs / FourgeMan. All Rights Reserved.  
Distributed under the **FourgeAI Labs Proprietary Software License (Version 1.0)**. See the `LICENSE` file for full terms.
