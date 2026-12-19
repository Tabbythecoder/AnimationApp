# Đóng góp

1. Tìm Issue hiện có bằng `gh issue list --state all`. Ghi cách tái hiện, mức ảnh hưởng và tiêu chí nghiệm thu.
2. Từ main đã cập nhật, tạo nhánh riêng như `git switch -c perf/1-wand-memory`. Mỗi Issue có một nhánh và một PR.
3. Khởi tạo Stretchy Studio theo README. Trên Linux chạy `./build-web.sh && npm test`. Với thay đổi đóng gói, chạy thêm `bash tests/all.sh` và `bash tests/package.sh`. Các bài kiểm thử bổ sung dùng Pillow và desktop-file-validate.
4. Dùng dữ liệu tổng hợp hoặc mẫu Learn. Đo hiệu năng trước và sau trên cùng cảnh, cùng kích thước và backend. Ghi cả trường hợp chậm hơn.
5. Xem `git diff --cached` và `git diff --cached --check`. Chỉ stage tệp cần thiết. Push nhánh và tạo PR với `Closes #N`. Chờ CI và chủ dự án review.

Không đưa bí mật, đường dẫn máy cá nhân, tranh riêng, cache, model hoặc bản build vào Git. Không force push, tự merge hoặc phát hành.

## Kiểm tra bộ cài

- Linux x86_64 cần gcc, bsdtar, FFmpeg, dpkg-deb và desktop-file-validate. Chạy `bash package.sh` cho AppImage và `bash packaging/linux.sh` cho DEB. Từ máy Arch có base-devel, chạy tiếp `bash packaging/arch.sh` bằng tài khoản thường.
- Windows x64 cần Node.js, FFmpeg và Inno Setup 6. Chạy `./packaging/windows.ps1` từ PowerShell với thư mục build/desktop chưa tồn tại. CI chạy thử cài đặt và gỡ trên runner tạm.
- Cả hai dùng Electron và FFmpeg bên ngoài. Kiểm tra quyền phân phối, shortcut, lưu, mở lại, xuất MP4 và gỡ cài đặt trên máy thật trước khi phát hành.

## Phiên bản và phát hành

Cập nhật SemVer trong package.json và CHANGELOG.md qua PR. Sau khi duyệt và merge, lấy ID của lần Checks thành công trên main. Trong thời hạn lưu artifact 7 ngày, chọn Actions → Prepare draft release, chạy trên main với ID đó. Workflow kiểm tra commit và checksum rồi tạo bản nháp vX.Y.Z. Bản có hậu tố được đánh dấu prerelease. Chủ dự án kiểm tra trước khi công bố.
