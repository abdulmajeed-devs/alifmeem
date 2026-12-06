#define AppVersion "0.2.0"

[Setup]
AppId={{9CC9D8CC-9F42-4BB8-972D-A77FF2A4B634}
AppName=Alif Meem Desktop
AppVersion={#AppVersion}
AppPublisher=Alif Meem
AppPublisherURL=https://alifmeem.net/
DefaultDirName={localappdata}\Programs\Alif Meem Desktop
DefaultGroupName=Alif Meem
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
OutputDir=output
OutputBaseFilename=AlifMeemDesktop-Setup
UninstallDisplayIcon={app}\alif-meem.exe
WizardStyle=modern

[Tasks]
Name: "startup"; Description: "Start the prayer widget when I sign in"; Flags: unchecked

[Files]
Source: "..\target\release\alif-meem.exe"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\Alif Meem Desktop"; Filename: "{app}\alif-meem.exe"
Name: "{userstartup}\Alif Meem Desktop"; Filename: "{app}\alif-meem.exe"; Parameters: "--background"; Tasks: startup

[Run]
Filename: "{app}\alif-meem.exe"; Description: "Open Alif Meem Desktop"; Flags: nowait postinstall skipifsilent
