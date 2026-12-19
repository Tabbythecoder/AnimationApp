# AnimationApp

Trình biên tập motion manga chạy offline. Tách lớp bằng mask, đặt khớp, tạo chuyển động trên timeline và xuất MP4.

![Workspace của AnimationApp với lớp tóc, nhân vật mẫu và timeline](docs/images/workspace.png)

## Installation

Cần Git, Node.js 22.16 trở lên, Electron và FFmpeg có libx264 trong PATH. Dùng tài khoản có quyền truy cập repo.

```sh
git clone https://github.com/Tabbythecoder/AnimationApp.git
cd AnimationApp
git submodule update --init upstream/stretchystudio
```

### Linux

```sh
./start
```

### Windows

Mở PowerShell trong thư mục dự án. Chạy Electron từ mã nguồn.

```powershell
electron .
```

Bản preview đã được kiểm tra trên Linux. Windows cần kiểm tra thêm giao diện và xuất video trên máy thật.

## Bắt đầu

Chọn **New Project** để tạo cảnh hoặc thả ảnh vào Home. Dùng **Learn → Practice** nếu muốn thử trên tranh mẫu. Nhấn **Ctrl+S** để lưu.

![Home với các mẫu dự án và mục tiếp tục công việc](docs/images/home.png)

[Hướng dẫn](docs/guide.md) · [Đóng góp](CONTRIBUTING.md) · [Thay đổi](CHANGELOG.md) · [Thành phần bên thứ ba](THIRD_PARTY.md)
