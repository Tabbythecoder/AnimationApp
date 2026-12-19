# Đóng góp

1. Tìm Issue hiện có bằng `gh issue list --state all`. Ghi cách tái hiện, mức ảnh hưởng và tiêu chí nghiệm thu.
2. Từ main đã cập nhật, tạo nhánh riêng như `git switch -c perf/1-wand-memory`. Mỗi Issue có một nhánh và một PR.
3. Khởi tạo Stretchy Studio theo README. Trên Linux chạy `./build-web.sh && npm test`. Với thay đổi đóng gói, chạy thêm `bash tests/all.sh` và `bash tests/package.sh`. Các bài kiểm thử bổ sung dùng Pillow và desktop-file-validate.
4. Dùng dữ liệu tổng hợp hoặc mẫu Learn. Đo hiệu năng trước và sau trên cùng cảnh, cùng kích thước và backend. Ghi cả trường hợp chậm hơn.
5. Xem `git diff --cached` và `git diff --cached --check`. Chỉ stage tệp cần thiết. Push nhánh và tạo PR với `Closes #N`. Chờ CI và chủ dự án review.

Không đưa bí mật, đường dẫn máy cá nhân, tranh riêng, cache, model hoặc bản build vào Git. Không force push, tự merge hoặc phát hành.
