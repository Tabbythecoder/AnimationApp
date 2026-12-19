# AnimationApp

- Làm việc trên nhánh riêng theo Issue. Kiểm tra remote và thay đổi chưa commit trước khi sửa. Không phát triển trực tiếp trên main.
- Giữ ứng dụng chạy offline. Tái sử dụng mô hình project, lịch sử, renderer và API hiện có. Giữ tương thích với project cũ.
- Không commit bí mật, dữ liệu người dùng, runtime, cache, model và đầu ra build. Giữ nguyên lịch sử hai submodule.
- Chạy kiểm thử phù hợp trong CONTRIBUTING.md. Đối với mask, kiểm tra cả Worker và đường dự phòng. Khi thay đổi UI, kiểm tra thao tác bàn phím, chuột và kích thước cửa sổ.
- Review diff trước khi commit. Ghi Issue, kết quả test và giới hạn trong PR. Chờ chủ dự án duyệt trước khi merge, force push hoặc phát hành.
