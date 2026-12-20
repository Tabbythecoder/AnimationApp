# Changelog

## Chưa phát hành

- Dựng trước vùng làm việc hoặc đoạn giữa các key đã chọn, xem trạng thái cache RAM trên timeline (#13).

### [Xuất video và xem trước · #11](https://github.com/Tabbythecoder/AnimationApp/issues/11)

- Xuất nền có hàng đợi, tiến độ, hủy, Work Area và kiểm tra bộ mã hóa thực tế.
- Sửa thời lượng AAC khi xuất đoạn ngắn, khôi phục vùng nền thay đổi và tra nhanh key mask.
- Thêm cache RAM tùy chọn, thông số hiệu năng và xử lý mặt nạ song song.

### [Hiệu năng cảnh nhiều lớp · #9](https://github.com/Tabbythecoder/AnimationApp/issues/9)

- Thêm Auto, 33% và 12,5% cho độ phân giải xem trước. Khi dùng Auto, dừng phát sẽ khôi phục độ phân giải đầy đủ.
- Tái sử dụng vùng vẽ Puppet Pin và tra cứu lớp matte theo ID trong mỗi lần dựng cảnh.
- Giảm giải mã PNG lặp và bộ nhớ vùng trong suốt khi xuất. Khung đứng hình vẫn được gửi đủ theo FPS.
- [Kết quả đo](docs/PERFORMANCE_RESULTS.md) gồm cả trường hợp tổng thời gian xuất tăng.

## 0.7.0-preview.1

- Thêm Home, Projects, Learn và Settings, mẫu canvas, ghim dự án và ảnh thu nhỏ.
- Lưu dự án di động, khôi phục autosave và tìm lại asset.
- Hỗ trợ composition con, alpha matte, keyframe mask dạng giữ và Puppet Pin.
- Đồng bộ biểu tượng ứng dụng trên desktop và trình duyệt.

[Giới hạn và kiểm thử](BAN-GIAO.md)
