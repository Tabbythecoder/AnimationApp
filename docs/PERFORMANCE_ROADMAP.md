# Lộ trình hiệu năng

## P0 còn lại

1. Đo playback và scrub trên Electron với 50, 100, 200, 500, 1000 lớp. Tách thời gian tính pose, vẽ, UI, chờ hiển thị và GC. Ghi p95, p99, khung rơi, RAM và backend thực.
2. Đo project dài nhiều ảnh khác nhau, cả PNG có metadata, pin sát mép, 4K, camera và audio. Theo dõi bộ nhớ khi mở đóng lặp lại. Chỉ mở rộng crop sang preview sau khi xác nhận hệ tọa độ mask, pin, mesh và pivot.
3. Đo tỷ lệ tái dùng nền trong canvas-stage.js và renderer.js. Xem xét cache dải tĩnh, giới hạn ảnh khi đổi cảnh và đo thêm khi ảnh ẩn vượt ngân sách 16 MiB.
4. Đo Auto trên Electron thật, kiểm tra pan và zoom khi đổi mức, đánh giá preview lúc kéo và scrub.
5. Đo riêng raster, ghi pipe, encode. Đo lại tổng xuất và RSS khi máy rảnh. Hai buffer chưa cho lợi ích. Thử encoder bằng clip thật khi có phần cứng và FFmpeg phù hợp.

## P1 và P2

Đo DOM timeline trước khi ảo hóa. Sau đó đánh giá dirty redraw, cache RAM, worker pool, ma trận và tái sử dụng frame tĩnh trên preview. GPU batching, mesh GPU, cache đĩa, export nền, hàng đợi và settings chờ số đo. Chưa có kết luận về 60 FPS.
