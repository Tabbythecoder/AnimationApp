# Thành phần bên thứ ba

| Thành phần | Phiên bản được tham chiếu | Phạm vi |
| --- | --- | --- |
| [Stretchy Studio](https://github.com/MangoLion/stretchystudio/blob/24a83a27ba43e43e9d2e3de5e33994594e6199c2/LICENSE) | `24a83a2` · MIT · © 2026 Nguyen Phan | Animation engine, transforms và armature organizer. Giữ nguyên LICENSE khi đóng gói. |
| [See-through](https://github.com/shitagaki-lab/see-through/blob/fc4440db7c076518e313f378e28b1504e9886a95/LICENSE) | `fc4440d` · Apache-2.0 | Submodule tùy chọn. Trình nhập PNG và JSON hoạt động độc lập. |

Không kèm model, dữ liệu mẫu hoặc bộ thư viện Python của See-through. README upstream ghi nhận bản quyền riêng của Tohoku Zunko Project. Phải kiểm tra điều khoản riêng cho từng tài nguyên trước khi phân phối. Khi phân phối lại mã Apache-2.0, giữ giấy phép, các thông báo áp dụng, NOTICE nếu có và đánh dấu tệp đã sửa.

Bản desktop đóng gói Electron, Node.js và thông báo giấy phép Chromium. FFmpeg chạy dưới dạng tiến trình riêng. Bản dựng bật GPL với libx264 và libx265, kèm LAME và zlib. Xem [FFmpeg](https://ffmpeg.org/legal.html), [x264](https://www.videolan.org/developers/x264.html) và các giấy phép trong resources/media/licenses. Khi phân phối, cung cấp cùng phiên bản mã nguồn và script dựng trong AnimationApp-media-source.tar.gz. Kiểm tra quyền phân phối codec tại thị trường phát hành.

Repo riêng tư chưa công bố giấy phép cho mã gốc và logo AnimationApp. Kiểm tra quyền sử dụng logo, nội dung và giấy phép runtime trước khi phát hành công khai.
