; EtherBond Windows One-Click Installer Script (Inno Setup 6)
; Copyright (c) 2026 FourgeAI LABS / FourgeMan. All Rights Reserved.
; Builds a standalone UAC-elevated Setup .exe that installs EtherBondService (boot-start)
; and EtherBond.Tray (live taskbar speed monitor) across Ethernet, Wi-Fi, USB, and Bluetooth.

#ifndef MyAppVersion
  #define MyAppVersion "1.03.00"
#endif

#ifndef StagingDir
  #define StagingDir "..\..\release-staging"
#endif

#ifndef OutputDir
  #define OutputDir "..\..\dist-windows"
#endif

#define MyAppName "EtherBond"
#define MyAppPublisher "FourgeAI LABS"
#define MyAppURL "https://github.com/fourgeailabs"
#define MyTrayExeName "EtherBond.Tray.exe"

[Setup]
AppId={{8F64D9C2-4B73-4E15-9A2B-6E40C8E9B104}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} {#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL={#MyAppURL}
DefaultDirName={autopf}\FourgeAILabs\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
LicenseFile=..\..\LICENSE
OutputDir={#OutputDir}
OutputBaseFilename=EtherBond-Setup-v{#MyAppVersion}-x64
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
CloseApplications=yes
UninstallDisplayName={#MyAppName} ({#MyAppVersion})
UninstallDisplayIcon={app}\Tray\{#MyTrayExeName}

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "Create a &desktop shortcut for EtherBond System Tray"; GroupDescription: "Additional shortcuts:"; Flags: unchecked

[Files]
Source: "{#StagingDir}\Service\*"; DestDir: "{app}\Service"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#StagingDir}\Tray\*"; DestDir: "{app}\Tray"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\scripts\install-service.ps1"; DestDir: "{app}\scripts"; Flags: ignoreversion
Source: "..\scripts\uninstall-service.ps1"; DestDir: "{app}\scripts"; Flags: ignoreversion
Source: "..\..\README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\LICENSE"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\{#MyAppName} System Tray"; Filename: "{app}\Tray\{#MyTrayExeName}"
Name: "{group}\Uninstall {#MyAppName}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName} System Tray"; Filename: "{app}\Tray\{#MyTrayExeName}"; Tasks: desktopicon

[Run]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\scripts\install-service.ps1"" -InstallDir ""{app}"""; StatusMsg: "Registering EtherBond boot service & equalizing all network adapters..."; Flags: runhidden waituntilterminated
Filename: "{app}\Tray\{#MyTrayExeName}"; Description: "Launch EtherBond System Tray speed monitor now"; Flags: nowait postinstall skipifsilent

[UninstallRun]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\scripts\uninstall-service.ps1"" -SkipDirRemoval"; RunOnceId: "RemoveEtherBondService"; Flags: runhidden waituntilterminated

[Code]
procedure CurStepChanged(CurStep: TSetupStep);
var
  ResultCode: Integer;
begin
  if CurStep = ssPostInstall then
  begin
    { The [Run] entry above registers EtherBondService by running
      install-service.ps1 hidden, and Inno does not check that entry's exit
      code. A failure there used to finish the install silently with no
      service on the PC at all and http://localhost:3000 refusing every
      connection. Verify the service really exists and say so loudly if not. }
    ResultCode := -1;
    if (not Exec('sc.exe', 'query EtherBondService', '', SW_HIDE, ewWaitUntilTerminated, ResultCode)) or (ResultCode <> 0) then
    begin
      Log('EtherBondService registration check failed: sc.exe query exit code ' + IntToStr(ResultCode));
      MsgBox('EtherBond was installed, but the EtherBondService Windows service is not registered, so the Web Dashboard at http://localhost:3000 will not work yet.' + #13#10#13#10 +
        'Details were logged to C:\ProgramData\EtherBond\install-service.log.' + #13#10#13#10 +
        'To fix it, open Windows PowerShell as Administrator and run:' + #13#10 +
        'powershell -ExecutionPolicy Bypass -File "' + ExpandConstant('{app}') + '\scripts\install-service.ps1" -InstallDir "' + ExpandConstant('{app}') + '"',
        mbError, MB_OK);
    end;
  end;
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
var
  ResultCode: Integer;
begin
  Result := '';
  // Stop any running Tray monitor and Windows Service cleanly for seamless in-place upgrades
  Exec('taskkill.exe', '/F /IM EtherBond.Tray.exe', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Exec('sc.exe', 'stop EtherBondService', '', SW_HIDE, ewWaitUntilTerminated, ResultCode);
  Sleep(1000);
end;
