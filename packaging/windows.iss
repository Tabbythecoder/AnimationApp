#define Version GetEnv("APP_VERSION")
[Setup]
AppId=AnimationApp
AppName=AnimationApp
AppVersion={#Version}
DefaultDirName={localappdata}\Programs\AnimationApp
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
OutputDir=..\dist
OutputBaseFilename=AnimationApp-{#Version}-windows-x64
SetupIconFile=..\build\app.ico
UninstallDisplayIcon={app}\app.ico
Compression=lzma2
SolidCompression=yes
[Files]
Source: "..\build\desktop\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion
Source: "..\build\app.ico"; DestDir: "{app}"; Flags: ignoreversion
[Icons]
Name: "{userprograms}\AnimationApp"; Filename: "{app}\packaging\AnimationApp.cmd"; WorkingDir: "{app}"; IconFilename: "{app}\app.ico"
