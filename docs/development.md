# Phát triển AnimationApp

Dùng Git, Node.js 22.16+, npm và FFmpeg có libx264. Cần quyền đọc kho riêng tư.

```sh
git clone https://github.com/Tabbythecoder/AnimationApp.git
cd AnimationApp
git submodule update --init upstream/stretchystudio
npm ci --ignore-scripts
node node_modules/electron/install.js
npm start
```

## Đóng gói thử nghiệm

Trên Linux cần GCC/G++, make, CMake, NASM, pkg-config, curl, tar, dpkg bsdtar và desktop-file-utils. Chạy `bash package.sh` để dựng FFmpeg, AppImage, DEB và gói Arch nếu có makepkg. Kiểm tra bằng `bash tests/package.sh`. Chạy `node tests/installed.mjs dist/production/linux-unpacked/animationapp x11` trong phiên đồ họa. Thay x11 bằng wayland để thử Wayland.

Với Windows, dùng MinGW-w64 POSIX trên Linux để chạy `bash packaging/media.sh win32`. Chuyển thư mục build/media-win32 sang cùng vị trí trên Windows, chạy `npm run build` để tạo NSIS. Chỉ chạy `packaging/windows.ps1` trong GitHub Actions vì bài thử tự cài và gỡ ứng dụng.
