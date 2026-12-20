# AnimationApp

Trình biên tập motion manga chạy offline. Tách lớp bằng mask, đặt khớp, tạo chuyển động trên timeline và xuất MP4.

![Workspace của AnimationApp với lớp tóc, nhân vật mẫu và timeline](docs/images/workspace.png)

## Làm việc với cảnh nhiều lớp

Trong **Home → Settings → Performance → Preview size**, chọn **Auto** nếu phát cảnh bị giật. Ứng dụng giảm độ phân giải xem trước khi vẽ chậm liên tục và trả về độ phân giải đầy đủ khi dừng. Mặc định vẫn là 100%. Độ phân giải và FPS của video xuất được đặt riêng.

Khi xuất, ứng dụng giữ lại các vùng ảnh vừa dùng để giảm số lần giải mã các chi tiết lặp như mắt và miệng. Bạn có thể mở dự án cũ trực tiếp, không cần cắt lại PNG thủ công.

[Xem kết quả đo và giới hạn](docs/PERFORMANCE_RESULTS.md) · [Các cải tiến tiếp theo](docs/PERFORMANCE_ROADMAP.md)

Trên desktop, dùng **Export → Work Area MP4** để xuất riêng đoạn đang chỉnh. Bạn có thể tiếp tục chỉnh sửa trong lúc xuất, theo dõi tiến độ hoặc hủy tác vụ. Xem [cách chọn encoder và giới hạn RAM](docs/guide.md#hiệu-năng-và-xuất-video).

## Tải ứng dụng

[Mở GitHub Releases](https://github.com/Tabbythecoder/AnimationApp/releases) và chọn tệp cho máy của bạn. Bản desktop đang được thử nghiệm nội bộ. Nếu chưa thấy bản phát hành, bộ cài chưa sẵn sàng để tải.

| Hệ điều hành | Tệp | Cách mở |
| --- | --- | --- |
| Windows x64 | `AnimationApp-Setup-x64.exe` | Mở bộ cài và chọn thư mục |
| Linux x86_64 | `AnimationApp-x86_64.AppImage` | Cho phép thực thi trong thuộc tính tệp rồi mở |
| Ubuntu / Debian | `AnimationApp-amd64.deb` | Mở bằng trình cài đặt phần mềm |
| Arch Linux | `AnimationApp-x86_64.pkg.tar.zst` | Dùng trình quản lý gói hỗ trợ tệp cục bộ |

## Bắt đầu

Chọn **New Project** để tạo cảnh hoặc thả ảnh vào Home. Dùng **Learn → Practice** nếu muốn thử trên tranh mẫu. Nhấn **Ctrl+S** để lưu.

![Home với các mẫu dự án và mục tiếp tục công việc](docs/images/home.png)

[Hướng dẫn](docs/guide.md) · [Phát triển](docs/development.md) · [Đóng góp](CONTRIBUTING.md) · [Thay đổi](CHANGELOG.md) · [Thành phần bên thứ ba](THIRD_PARTY.md)
