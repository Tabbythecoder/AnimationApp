# Download and install

[GitHub Releases](https://github.com/Tabbythecoder/AnimationApp/releases) is the distribution page. Public installers are pending. Until a release appears, follow the [source setup](development.md). GitHub's automatic source archives omit submodule contents.

## Choose a package

| Platform | Release asset | Install or open |
| --- | --- | --- |
| Windows x64 | `AnimationApp-Setup-x64.exe` | Run the installer, choose a folder and open AnimationApp from Start. |
| Linux x86_64 | `AnimationApp-x86_64.AppImage` | Enable execution in file properties and double-click it. |
| Debian or Ubuntu amd64 | `AnimationApp-amd64.deb` | Run `sudo apt install ./AnimationApp-amd64.deb`. |
| Arch Linux x86_64 | `AnimationApp-x86_64.pkg.tar.zst` | Run `sudo pacman -U ./AnimationApp-x86_64.pkg.tar.zst`. |

Desktop builds include the editor and FFmpeg. The separate media source archive contains codec sources and build instructions.

## Verify the download

Download the matching checksum file from the same release. From the folder containing both files, compare the hash with the line for your exact filename. Stop if they differ.

**Windows PowerShell**

```powershell
Get-FileHash .\AnimationApp-Setup-x64.exe -Algorithm SHA256
Get-Content .\windows.sha256
```

**Linux**

```sh
sha256sum -c linux.sha256 --ignore-missing
```

Check that your chosen package is listed as OK.

## Update

Save the project, back up its folder with all linked artwork and audio, then close the editor. Install the new package or replace the AppImage in its existing location. Open a copy of the project first and export a short work area to check playback and sound.

[First scene](../README.md#try-your-first-scene) · [User guide](guide.md) · [Changes](../CHANGELOG.md)
