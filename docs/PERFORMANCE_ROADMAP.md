# Lộ trình hiệu năng

Đã giảm kiểm tra clip thừa trong bộ ghép CPU (#15). Cần đo tiếp cảnh nhiều lớp cắt qua cùng một cạnh và thời gian hiển thị thật của Electron. Xem [số đo](PERFORMANCE_RESULTS.md).

## P0 còn lại

1. Đo playback và scrub trên Electron với 50, 100, 200, 500, 1000 lớp. Tách thời gian tính pose, vẽ, UI, chờ hiển thị và GC. Ghi p95, p99, khung rơi, RAM và backend thực.
2. Đã đo 32 ảnh RGBA thưa 4K khác nhau trên CPU (#16). Đo thêm project dài có metadata, pin sát mép, camera và audio. Theo dõi bộ nhớ khi mở đóng lặp lại. Chỉ mở rộng crop sang preview sau khi xác nhận hệ tọa độ mask, pin, mesh và pivot.
3. Đo tỷ lệ tái dùng nền trong canvas-stage.js và renderer.js. Xem xét cache dải tĩnh, giới hạn ảnh khi đổi cảnh và đo thêm khi ảnh ẩn vượt ngân sách 16 MiB.
4. Đo Auto trên Electron thật, kiểm tra pan và zoom khi đổi mức, đánh giá preview lúc kéo và scrub.
5. Đo riêng raster, ghi pipe, encode. Đo lại tổng xuất và RSS khi máy rảnh. Hai buffer chưa cho lợi ích. Thử encoder bằng clip thật khi có phần cứng và FFmpeg phù hợp.

## P1 và P2

Đo DOM timeline trước khi ảo hóa. Sau đó đánh giá dirty redraw, cache RAM, worker pool, ma trận và tái sử dụng frame tĩnh trên preview. GPU batching, mesh GPU, cache đĩa, export nền, hàng đợi và settings chờ số đo. Chưa có kết luận về 60 FPS.

## Kiểm kê 16 phase sau đợt 4

| Phase | Phạm vi đã triển khai | Việc còn lại |
|---|---|---|
| 01 | Đo p50/p95/p99 trong benchmark, overlay và thời gian pipe | Long task, CPU và RSS cả cây, dropped frames |
| 02 | Crop, chia sẻ ảnh theo nguồn, cache ảnh ẩn | Đo 4K riêng, giới hạn texture |
| 03 | Khôi phục vùng nền bị che trên CPU | Cache dải tĩnh xen kẽ, phụ thuộc nhóm |
| 04 | WebGL2 cho preview layer, thống kê upload/draw, phục hồi context | Đo GPU thật, đánh giá batching và mesh |
| 05 | Map matte, tìm nhị phân key mask | Profile pose, IK, phân bổ tạm |
| 06 | Hàng timeline và danh sách layer theo viewport | Đo scrub, tái sử dụng DOM |
| 07 | LRU RAM có giới hạn, dựng trước, thanh cache và clear | Dựng trước layer động đặc biệt, đánh giá cache đĩa |
| 08 | Auto khi phát và tua timeline, trả Full khi dừng | Đo thêm thao tác kéo trực tiếp trên canvas |
| 09 | Pool Worker cho mask, truyền buffer, fallback | Hủy chuẩn bị frame cũ và đo OffscreenCanvas |
| 10 | Raw stream, backpressure, đo pipe | Tách chi phí encoder và giảm RSS |
| 11 | Thử encoder thực, chọn khả dụng, thử lại CPU | Kiểm chứng driver GPU và lựa chọn tự động theo tốc độ |
| 12 | Draft, Fast, Balanced, High Quality và Master x264 | Tùy chọn bitrate, định dạng và audio chi tiết |
| 13 | Khung tĩnh và giữ key khi lệnh vẽ khớp | Đo thêm clip có physics và nhiễu |
| 14 | Hàng đợi, tiến độ, hủy, Work Area, snapshot | Mở thư mục từ hàng đợi, thử lỗi đĩa đầy |
| 15 | Cài đặt cache, worker, overlay và trạng thái Electron | Ngân sách GPU, quản lý cache đĩa |
| 16 | So sánh hash, audio, timing, CPU, Zen và Electron | Đo GPU, Windows thật, rig nhiều nhân vật và so sánh thời gian F/G |

## VFX Studio · #30

Đã kiểm tra dùng lại nền có hiệu ứng tĩnh và giảm lượt trộn. Cần đo bộ nhớ theo thời gian với nhiều video 4 MP, thời gian seek, cache theo ngân sách byte và proxy. Cần kiểm tra shader GPU, giới hạn tài nguyên và sai số ở 1080p/4K. Khi ghép tối ưu #28 phải loại lớp có VFX khỏi holdPlan và loại buffer isolate khỏi panRows. Kiểm tra các khung xuất có hạt thay đổi khi transform đứng yên.

### Video và VFX · #30 · 27/12/2026

Đã có proxy video theo mức preview, bộ đệm lô PNG theo byte và bài đo CPU 4K riêng. Cần đo peak RSS cả tiến trình FFmpeg và GPU khi nhiều clip phát đồng thời, theo dõi bộ nhớ khi mở đóng nhiều project, thử clip có kích thước lẻ và đo thời gian vẽ nhóm adjustment lồng sâu trên máy cấu hình thấp. Xem [kết quả](PERFORMANCE_RESULTS.md).

## Cập nhật 24/12/2026 · #28

- Đã đo lại A–G ba lần mỗi bản, giảm số lần ghi khi giữ hình và chi phí pan ngang trên CPU. Xem [kết quả và các ca chậm hơn](PERFORMANCE_RESULTS.md). Giữ đường xuất đầy đủ khi có comp lồng, motion blur, pin, matte hoặc mask động.
- Đã đo ba lần mở và đóng 32 PNG 4K khác nhau trên Electron. Cần đo thêm sau thời gian chờ dài hơn, tách bộ nhớ renderer, GPU và bộ nhớ dùng chung. Kiểm tra tác động của ảnh thu nhỏ và vòng đời texture trước khi đổi cách lưu ảnh trong preview.
- Tiếp tục theo dõi p99 của cảnh A, B bằng chuỗi dài hơn và profile cấp phát. Kiểm tra thêm cảnh camera xoay, lớp chồng dày, khoảng giữ dài trên hai phút và các driver phần cứng.

## #34 · VFX

Đã kiểm tra cache ảnh overlay khi xuất, proxy WebM có alpha và đo PSS theo tiến trình qua ba lần đóng project. Cần tách chi phí cache giải mã của Chromium và canvas khỏi dữ liệu thử, kiểm tra nhiều video 4 MP và theo dõi lâu hơn. Xem [kết quả](PERFORMANCE_RESULTS.md).

## Theo dõi bộ nhớ 4K khi đổi dự án (#40)

Đã bổ sung đối chứng cùng nguồn và đổi nguồn qua ba chu kỳ, kiểm tra cache sau khi đóng và sau 10 giây nghỉ. Xem [cách đo và số liệu PSS](PERFORMANCE_AUDIT.md#closing-sparse-4k-projects-with-changing-sources-40). Tiếp theo cần đo dài hạn, phân tích bộ nhớ ảnh giải mã, canvas và đo VRAM riêng.
