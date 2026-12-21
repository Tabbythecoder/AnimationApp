# Run AnimationApp from source

Install Git, Node.js 22.16 or later, npm and FFmpeg with libx264. The initial setup downloads dependencies. Editing works offline.

```sh
git clone https://github.com/Tabbythecoder/AnimationApp.git
cd AnimationApp
git submodule update --init upstream/stretchystudio
npm ci --ignore-scripts
node node_modules/electron/install.js
npm start
```

## Source layout

| Path | Purpose |
| --- | --- |
| `src/` | Editor, project model, renderer, media and worker modules |
| `main.cjs`, `preload.cjs` | Electron entry point and desktop bridge |
| `manga` | Command-line tools and Live client entry point |
| `tests/` | Regression tests, desktop checks and benchmarks |
| `packaging/` | Platform builds, media sources and installer checks |
| `upstream/` | Pinned dependencies. See-through is optional. |

On Linux run `./build-web.sh` to generate `browser.html` and `web-bundle.js`. The script falls back to the Node bundler when esbuild is unavailable. Run `npm test` after building.

## Linux packages

Install GCC, G++, make, CMake, NASM, pkg-config, curl, tar, dpkg, bsdtar and desktop-file-utils. Install makepkg for the Arch package. The build prepares FFmpeg and writes packages under `dist/production/`.

```sh
bash package.sh
bash tests/package.sh
node tests/installed.mjs dist/production/linux-unpacked/animationapp x11
```

Use `wayland` as the last argument in a Wayland session. The installed editor check uses an isolated profile.

## Windows installer

On Linux with MinGW-w64 POSIX, run `bash packaging/media.sh win32`. Copy `build/media-win32` into the same location in the Windows checkout. Run `npm run build` on Windows to create the NSIS installer. Run `packaging/windows.ps1` only on the disposable CI runner because it installs, reinstalls and removes the application.

[Contribution checklist](../CONTRIBUTING.md) · [Performance measurements in Vietnamese](PERFORMANCE_RESULTS.md)
