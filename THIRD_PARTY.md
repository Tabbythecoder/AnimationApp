# Credits and distribution

AnimationApp has no published license for its original code or branding. The licenses below cover their respective components. Confirm permissions for original artwork, logos, code and bundled dependencies before distributing a build.

| Component | Revision | Use |
| --- | --- | --- |
| [Stretchy Studio](https://github.com/MangoLion/stretchystudio/blob/24a83a27ba43e43e9d2e3de5e33994594e6199c2/LICENSE) | `24a83a2` · MIT · © 2026 Nguyen Phan | Animation engine, transforms and armature organizer. Keep the license with packaged files. |
| [See-through](https://github.com/shitagaki-lab/see-through/blob/fc4440db7c076518e313f378e28b1504e9886a95/LICENSE) | `fc4440d` · Apache-2.0 | Optional inference tools. The PNG and JSON importer works independently. |

See-through weights, Python dependencies and sample data are excluded. Upstream identifies separate rights for Tohoku Zunko Project materials. Check each asset individually. When redistributing Apache-2.0 code, preserve the license, applicable notices and any NOTICE file, and identify modified files.

Desktop packages include Electron, Node.js and Chromium notices. [FFmpeg](https://ffmpeg.org/legal.html) runs as a separate process. The GPL-enabled build includes [x264](https://www.videolan.org/developers/x264.html), x265, LAME, zlib and the libvpx VP8/VP9 decoders. Keep the notices in `resources/media/licenses` and supply the matching sources and build scripts in `AnimationApp-media-source.tar.gz`. Review codec distribution rights for each target market.
