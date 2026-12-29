# Kết quả P0 trên Linux x64

## Ghép composition trên CPU · #15

So với 42f2df8, Node 26.13.1, ba tiến trình riêng mỗi phía trên cùng máy. Chạy `node tests/perf/clip.mjs` (60 khung 1080p, 500 lớp bán trong suốt, hai clip) và các ca A, D, F, G với script matrix.mjs của #14 tại 2ca0479, trỏ import vào từng bản. Trung vị của ba lượt, bỏ khung đầu khi tính phân vị. A và D có 29 mẫu warm, p99 là mẫu lớn nhất.

| Ca | Khung đầu ms | p50 ms | p95 ms | p99 ms | Peak RSS Node MiB |
|---|---:|---:|---:|---:|---:|
| Clip lồng | 137,29 → 51,64 | 100,73 → 41,75 | 103,77 → 42,20 | 104,78 → 43,15 | 94,8 → 81,5 |
| D · 500 lớp, camera, blur | 3825 → 3765 | 29,93 → 19,64 | 31,13 → 22,75 | 46,58 → 29,08 | 288,3 → 285,2 |
| A · 50 lớp xoay | 426 → 411 | 2,51 → 2,46 | 2,80 → 2,80 | 2,91 → 3,15 | 168,0 → 166,4 |

SHA-256 RGBA bằng nhau theo từng ca. F và G không dùng clip, dùng để rà hồi quy. FFprobe xác nhận F đủ 300 khung và AAC 10 s, G đủ 900 khung 30 s. F mất 1960 → 1905 ms, RSS 183,5 → 193,1 MiB. G mất 4608 → 4679 ms, trong đó chờ pipe 3806 → 3923 ms, RSS 189,1 → 179,7 MiB. Chưa giải quyết thời gian chờ FFmpeg (#11). Số đo CPU không thể hiện FPS trình chiếu.

## Mốc P0 ban đầu

Core i5-12450HX, Node 26.13.1, cùng máy và cùng dữ liệu trước và sau. Trung vị của ba tiến trình độc lập mỗi phiên bản. Cold là khung đầu khi cache ứng dụng trống, warm là các khung sau. Không xóa cache đĩa của hệ điều hành.

| Chỉ số | Trước | Sau |
|---|---:|---:|
| CPU 50 lớp, 15 khung 1080p, tổng dựng (ms) | 881,04 | 213,77 |
| Khung đầu (ms) | 179,93 | 133,02 |
| Warm p50 / p95 / p99 (ms) | 49,40 / 53,16 / 53,16 | 5,70 / 9,13 / 9,13 |
| Peak RSS Node (MiB) | 303,1 | 173,3 |
| Manga 54 lớp, 12 khung, tổng dựng (ms) | 2923,30 | 479,83 |
| Khung đầu (ms) | 2914,71 | 470,79 |
| Warm p50 / p95 / p99 (ms) | 0,69 / 1,06 / 1,06 | 0,62 / 1,63 / 1,63 |
| Giải mã 50 PNG đang hiện (ms) | 2677,93 | 262,21 |
| Peak RSS Node khi dựng (MiB) | 400,8 | 177,4 |
| Xuất MP4 H.264 1080p, 0,5 giây (ms) | 2968,85 | 546,45 |
| Tốc độ xuất gồm khởi động (khung/s) | 4,04 | 21,96 |
| Dung lượng MP4 (byte) | 297851 | 297851 |
| Zen headless, draw 12 pin p50 / p95 (ms) | 27 / 33 | 11 / 18 |
| PSS đỉnh cây trình duyệt (MiB) | 2631 | 868 |

Cảnh tổng hợp dùng 50 bộ đệm 1920×1080 khác nhau, mỗi vùng 56×30, 12 pin. Hàm read tạo RGBA giả lập để tách chi phí raster khỏi codec. Chi phí tạo bộ đệm tăng từ 13,46 lên 25,97 ms. Cảnh Manga dùng 0,5 giây đầu của Manga.json ở 24 FPS, 4 lớp chớp mắt đang ẩn. Đây là đoạn tĩnh, mức giảm thời gian xuất 81,6% chủ yếu do khởi động. Warm p95 tăng 0,57 ms, chỉ có 11 mẫu warm mỗi lượt. Cần chạy clip dài trước khi suy rộng.

Hash SHA-256 chuỗi RGBA trước và sau giống nhau ở từng cảnh. Sáu MP4 cùng hash 6e402fdb7353eb800bd41eeea99589fc1d4a513f286f3eb4e95539531640ca22. ffprobe đếm 12 khung H.264 1920×1080. RSS Node tính đến hết lượt raster, chưa tính tiến trình FFmpeg.

Zen headless dùng 12 canvas nguồn 1280×720 riêng, 5 lượt làm nóng và 45 mẫu. Đo thời gian gọi draw, chưa đo FPS hiển thị. Đỉnh PSS dao động mạnh, khoảng 1621–2716 MiB ở bản gốc. Tua tới 0, 1323, 410, 1323 ms cho ảnh giống khi xóa pool rồi vẽ lại. Kiểm tra tua chạy riêng sau benchmark.

## Tái hiện

Dùng cùng script trong tests/perf trên cả hai checkout. Chạy từ gốc mỗi checkout, đặt MANGA_JSON trỏ tới dữ liệu riêng. Lệnh headless cần Zen và tệp JSON đầu vào. Ca pins tự tạo scene. Dùng thư mục đầu ra trống mỗi lần.

```sh
./build-web.sh
out=$(mktemp -d)
for i in 1 2 3
do
  node tests/perf/export.mjs
  node tests/perf/export.mjs "$MANGA_JSON" "$out/$i.mp4"
done
node tests/perf/headless.mjs . "$MANGA_JSON" "$out/pins" pins 3
```

Không đổi CRF, FPS, độ phân giải hoặc dữ liệu project. Các số trên đo bằng CLI và Zen, cần đo lại trên desktop đã đóng gói.

## Đợt 2 · clip 10 giây với âm thanh

Mốc trước là bản P0 đầu tiên đã crop ảnh. Chạy ba tiến trình Node cho mỗi bản bằng `node tests/perf/stream.mjs PROJECT WAV OUTPUT.mp4` với đường dẫn đầu ra mới mỗi lần. Dùng Manga 54 lớp, 1920×1080, 30 FPS, WAV mono 440 Hz 48 kHz. Tổng dựng loại trừ thời gian băm. Xuất chạy lại từ đầu với FFmpeg hệ thống. Các lượt đo có tải nền khác nhau, gồm một lượt sau chạy cùng Zen.

| Trung vị | P0 đầu | Bản đóng gói mới |
|---|---:|---:|
| Dựng RGBA 300 khung (ms) | 932 | 777 |
| Khung đầu (ms) | 473 | 487 |
| Xuất H.264 + AAC (ms) | 2110 | 2220 |
| Tốc độ xuất (khung/s) | 142,2 | 135,1 |
| Peak RSS Node cả hai bước (MiB) | 190,1 | 206,4 |
| Lượt giải mã khi dựng | 54 | 54 |

Cả sáu lần có cùng SHA-256 RGBA và cùng SHA-256 MP4. ffprobe đếm 300 khung, hình dài 10 s, AAC 9,984 s như bản cũ. Chưa đo độ đồng bộ thoại. Thời gian dựng giảm 16,6%, tổng xuất tăng 5,2% trong mẫu này. Chưa kết luận cải thiện tốc độ xuất dài. Thử hai buffer cho kết quả 2152 ms với cảnh trên và 2025 ms so với 1983 ms khi thêm đối số `motion` để xoay sáu lớp. RSS tăng ở cả hai ca nên đã loại thử nghiệm.

Zen headless chạy lại tests/perf/pins.js với 12 pin, draw p50 12 ms, p95 17 ms. Dùng chi phí giả lập để kiểm tra ngưỡng Auto, kích thước canvas thực, thời gian chờ và khôi phục khi dừng. Chưa đo FPS hiển thị trên GPU thật.

## Đợt 3 · ảnh lặp và tra cứu matte

Chạy `node tests/perf/reuse.mjs` ba lần mỗi phía trên cùng máy. Mốc trước là đợt 2. Đo 60 khung 1080p, hai PNG tổng hợp luân phiên qua 20 keyframe mask. Thời gian dựng gồm giải mã, loại trừ tạo PNG, băm và FFmpeg đầu ra.

| Trung vị | Trước | Sau |
|---|---:|---:|
| Lượt giải mã | 20 | 2 |
| Dựng 60 khung (ms) | 1436,54 | 179,40 |
| Peak RSS Node (MiB) | 162,7 | 106,7 |

SHA-256 RGBA của cả sáu lượt là `b0286a6fd805e4e9017925e514396b863cfe78a937f5d4d1ebc28ee5af859733`.

Cảnh thứ hai gắn matte cho một nửa số lớp, mọi lớp có key xoay. Bỏ 20 lần đầu, đo 100 lần lập danh sách vẽ mỗi lượt. Bảng ghi trung vị của ba lượt theo ms. Phép đo này chưa gồm vẽ pixel hay hiển thị lên màn hình.

| Lớp | p50 trước → sau | p95 trước → sau | p99 trước → sau |
|---:|---:|---:|---:|
| 50 | 0,038 → 0,034 | 0,094 → 0,088 | 0,152 → 0,123 |
| 100 | 0,080 → 0,061 | 0,164 → 0,148 | 0,193 → 0,215 |
| 200 | 0,139 → 0,106 | 0,261 → 0,209 | 0,311 → 0,287 |
| 500 | 0,523 → 0,272 | 0,772 → 0,540 | 0,872 → 0,652 |
| 1000 | 1,546 → 0,544 | 2,051 → 1,001 | 2,175 → 1,161 |

p99 ở 100 lớp tăng 0,022 ms. Chi phí bộ nhớ riêng của Map chưa đo tách biệt.

## PNG thưa và bộ nhớ tạm · #16

Linux x64, Node 26.13.1, trung vị ba tiến trình mới cho mỗi ca trên 42f2df8 và nhánh #16 độc lập. Chạy `node tests/perf/png.mjs` và thêm đối số `dense` cho ảnh phủ kín. Với 32 lần giải mã cùng PNG 3840 × 2160, bỏ lần đầu khi tính trung vị. Thời gian giải mã ảnh thưa 25,11 → 20,38 ms và tìm biên alpha 6,40 → 1,84 ms. Ảnh phủ kín 24,68 → 20,84 ms và 0,048 → 0,065 ms.

Ma trận dùng script của #14 tại 2ca0479 với import trỏ vào từng bản. A, D, E có 30 khung, p99 là giá trị lớn nhất của 29 khung warm. RSS tính cả tạo project trong Node, không tính FFmpeg. Hash RGBA mỗi ca trùng giữa các bản.

| Ca | Khung đầu ms | p50 ms | p95 ms | p99 ms | Peak RSS MiB |
|---|---:|---:|---:|---:|---:|
| E · 32 ảnh 4K | 1037 → 684 | 0,067 → 0,117 | 0,325 → 0,199 | 1,328 → 0,271 | 276 → 198 |
| A · 50 lớp | 426 → 261 | 2,51 → 2,70 | 2,80 → 2,99 | 2,91 → 3,06 | 168 → 114 |
| D · 500 lớp | 3825 → 2583 | 29,93 → 34,49 | 31,13 → 37,56 | 46,58 → 43,34 | 288 → 258 |

Chỉ thay kích thước chunk và dò hàng trống từng làm RSS ca E tăng lên 315 MiB. Bản cuối giải phóng vùng tạm sau crop. Các ca A và D có p50 warm tăng. F đủ 300 khung và AAC 10 s, RSS 184 → 121 MiB nhưng tổng thời gian 1960 → 2156 ms. G đủ 900 khung, RSS 189 → 115 MiB và tổng 4608 → 5839 ms, riêng chờ pipe 3806 → 5079 ms. Chưa kết luận tốc độ xuất dài hay quan hệ nhân quả từ các lượt chạy không xen kẽ. Xem #11.

## Đợt 4 · #11

[Follow-up measurements and Linux profiler](EXPORT_PROFILE.md)

Linux x64, cùng máy với đợt 3. Trung vị của ba tiến trình Node, cùng đầu vào trên mỗi cặp đo.

| Ca đo | Trước | Sau |
|---|---:|---:|
| Dựng 1080p, nền tĩnh và cánh tay xoay, warm p50 (ms) | 0,850 | 0,254 |
| Warm p95 (ms) | 1,032 | 0,360 |
| Peak RSS Node (MiB) | 97,3 | 96,9 |
| 100.000 lượt tra 1.000 key mask (ms) | 192,8 | 4,86 |
| Dựng 300 khung, 54 lớp (ms) | 753 | 759 |
| Xuất MP4 H.264 và AAC 10 giây (ms) | 2193 | 2231 |
| Peak RSS Node khi chạy cả hai bước (MiB) | 212 | 223 |

Chạy `node tests/perf/damage.mjs` với 150 khung, bỏ khung đầu khi tính phân vị. Cả sáu lần có cùng SHA-256 RGBA. Chạy `node tests/perf/lookup.mjs` với thứ tự thời gian không tuần tự cho cùng tổng 2047620000. Chỉ đo tra key, chưa tách RSS của bước này.

Chạy lại tests/perf/stream.mjs với clip đợt 3. Trong lần xuất, trung vị dựng là 751 ms và chờ ghi pipe 1406 ms. Thời gian ghi gồm truyền dữ liệu và chờ FFmpeg nhận thêm, không phải phép đo riêng thời gian mã hóa. Tổng thời gian và RAM đều tăng nhẹ. Hash RGBA và luồng H.264 trùng bản trước. Tệp MP4 thay đổi vì AAC được giới hạn theo thời lượng hình. ffprobe báo 300 khung và hai luồng dài 10 giây. Ca Work Area 0,5 giây trước có AAC dài 0,981 giây, sau sửa cả hai luồng dài 0,5 giây, 15 khung.

Zen headless chạy tests/perf/frames.js xác nhận 2 lần dùng lại, 3 lần dựng mới, không giữ hình sai sau chỉnh key hoặc tắt cache. Kiểm tra Worker song song so với đường đồng bộ trong tools.js. Electron X11 và Wayland đã qua tests/installed.mjs, gồm kiểm tra tiến độ và khởi tạo thực libx264, libx265. Chưa có số đo GPU phần cứng. Gói Linux dùng lại FFmpeg đã biên dịch.

## Ma trận A–G · #13

Chạy `node tests/perf/matrix.mjs A` và lặp lại tới G, ba tiến trình riêng mỗi ca trên từng mốc 39ebe57 và 7f07502. PNG tổng hợp RGBA trong suốt có nội dung 40×24 pixel, vị trí và màu khác nhau. Tính thời gian dựng sau khi tạo dự án. RSS gồm cả bước tạo dự án trong Node. Các cột thể hiện trung vị trước → sau. A–E dùng 30 khung, bỏ khung đầu khi tính phân vị warm. Với 29 mẫu, p99 bằng mẫu lớn nhất.

| Ca | Cold ms | p50 ms | p95 ms | p99 ms | Peak RSS MiB |
|---|---:|---:|---:|---:|---:|
| A · 50 lớp xoay | 428 → 464 | 2,654 → 2,717 | 2,924 → 3,691 | 5,052 → 4,094 | 181 → 167 |
| B · 80 tĩnh và 20 động | 807 → 864 | 1,614 → 1,087 | 1,945 → 1,485 | 2,939 → 2,328 | 200 → 202 |
| C · 200 lớp, IK, mesh, pin và mask | 1597 → 1627 | 1,315 → 0,860 | 6,959 → 6,256 | 9,000 → 9,447 | 219 → 229 |
| D · 500 lớp trong 5 comp, camera và blur | 4044 → 4034 | 32,080 → 31,678 | 34,249 → 32,665 | 50,914 → 49,798 | 291 → 289 |
| E · 32 ảnh thưa 4K | 1048 → 1045 | 0,077 → 0,082 | 0,328 → 0,382 | 1,076 → 1,082 | 303 → 304 |

A–E có SHA-256 RGBA trùng khớp giữa cả sáu lần cho từng ca. A và E tăng p95. C tăng RSS. D vẫn có khung vượt 33,33 ms. Đây là số đo CPU, không bao gồm UI và tốc độ hiển thị. C dùng IK để đặt key trước khi xuất. D dùng năm nhóm lớp tổng hợp, chưa kiểm tra rig nhiều nhân vật thật.

F xuất 300 khung có AAC trong 2140 ms, G xuất 900 khung có nhiều khoảng đứng hình trong 5826 ms trên 7f07502. ffprobe xác nhận số khung. Bản cũ chưa hỗ trợ callback thời gian nên chưa đối chiếu tốc độ F/G. Peak RSS Node lần lượt 180 → 180 và 173 → 188 MiB.

## Dựng trước · #13

Zen headless tests/perf/frames.js xác nhận dựng đủ 6 khung cho vùng 200 ms ở 30 FPS, dùng lại khi chọn đúng thời điểm, xóa cache, hủy và giới hạn theo key đã chọn. Chưa có so sánh FPS khi bật và tắt pre-render trên phần cứng thật.

## Interactive playback and scrubbing · #21

Run `./build-web.sh`, `node bundle.mjs` and `node_modules/.bin/electron tests/perf/electron.cjs`. The harness injects a synthetic scene into a private browser bundle. It tests key stepping, marker snapping, pointer cancellation and a viewport change from 1280 × 800 to 1024 × 720. For older revisions that draw on every event, omit the new draw-count and cancellation assertions when measuring a baseline.

Medians of three Linux Electron runs per version against d6c0585, 60 FPS cap, Auto preview, 1920 × 1080 projects sharing a small sprite. One in five sprites rotates. Each playback sample covers 1.5 seconds after warmup. Scrubbing sends four moves per display cycle for 24 cycles.

| Layers | Draws/s before → after | Draw p95 ms before → after | New p99 ms | Scrub ms before → after |
| --- | --- | --- | --- | --- |
| 50 | 47.9 → 60.0 | 6.4 → 5.2 | 7.7 | 341 → 173 |
| 100 | 47.9 → 60.0 | 6.8 → 5.7 | 8.5 | 239 → 161 |
| 200 | 47.9 → 60.0 | 6.1 → 6.0 | 9.1 | 279 → 164 |
| 500 | 47.9 → 60.0 | 9.4 → 8.5 | 10.2 | 431 → 183 |
| 1000 | 47.7 → 60.0 | 10.1 → 11.5 | 12.7 | 747 → 334 |

The new version drew 24 times during each scrub, down from 96–97. Median end-of-run Electron working sets summed to 939 MiB before and 938 MiB after. Shared memory can be counted twice. The missed-frame estimate compares draw count with the configured cap. Display presentation and peak memory require separate measurement.

Electron reported enabled WebGL, GPU compositing and rasterization. The layer preview recorded one WebGL upload and one draw per scene. The stage used Canvas 2D. Independent full-resolution textures need a separate test. An interrupted trial with physical pointer input was discarded and repeated with input isolated. The driver now filters physical pointer and keyboard events in the benchmark window.

## VFX Studio · #30 · 27/12/2026

Cùng máy Linux, Node 26.13.1, CPU, project tổng hợp 640 × 360, 60 khung. Mỗi ca chạy khởi động một lượt rồi lấy trung vị năm lượt. Số đo là ms/khung của renderFrames, không gồm mã hóa hay thời gian vẽ giao diện. Trước và sau so sánh vòng trộn RGBA cũ với đường xử lý trực tiếp khi opacity bằng 100%, blend normal và không dùng mask.

| Hiệu ứng trên ảnh chuyển động | Trước | Sau |
| --- | ---: | ---: |
| Color Tint | 4,584 | 3,608 |
| Eye Glow | 9,412 | 8,561 |
| Sparks | 3,170 | 2,075 |

Chạy `node tests/vfx-bench.mjs "Color Tint" background` để so sánh bộ đệm nền. Hai lớp cùng dùng hình 128 × 128. Một lớp tĩnh có Color Tint, lớp trên dịch chuyển. Tắt cache đạt 3,948 ms/khung, bật đạt 1,205 ms/khung. Năm cặp lượt đảo thứ tự cho cùng SHA-256 trên 60 khung RGBA. Ca này đo riêng tác động của việc dùng lại nền. Chưa đo RAM đỉnh theo từng hiệu ứng hoặc kiểm tra tương tự trên 4K.

Electron so với CPU trên cảnh mẫu 128 × 72 trước encode có sai số tuyệt đối trung bình 0 với Eye Glow + Sparks và 0,00453 với Exposure + LUT + Gaussian Blur + Turbulent Displace trên thang 0–255. Không suy rộng sang mọi hiệu ứng và máy.

## Video overlay và nền 4K · #30 · 27/12/2026

Linux x64, Node 26.13.1, bản tích hợp #28, #29, #30. Chạy ba tiến trình độc lập mỗi chế độ, xen kẽ thứ tự. Dùng lệnh `node tests/perf/vfx-4k.mjs MODE build/media-linux/ffmpeg` với từng chế độ bên dưới. Cold là lần gọi đầu. Warm lấy trung vị của năm lần sau trong từng tiến trình, sau đó lấy trung vị ba tiến trình. Peak RSS đo riêng Node, chưa tính FFmpeg con.

| Dữ liệu và chế độ | Cold ms | Warm ms | Peak RSS MiB |
|---|---:|---:|---:|
| CPU 3840 × 2160, direct | 883,00 | 683,85 | 301,0 |
| CPU 3840 × 2160, cache | 883,32 | 0,73 | 233,1 |
| Video 1920 × 1080, full | 227,96 | 256,23 | 84,2 |
| Video 480 × 270, quarter | 58,85 | 87,79 | 70,1 |

Cảnh CPU là một nền màu đồng nhất 4K có Color Tint và một lớp bán trong suốt 160 × 96 dịch ngang. Mỗi lần đo một khung, bỏ thời gian tính hash. Cả sáu khung RGBA trùng khớp ở hai chế độ, SHA-256 `3a3fdb0b22d0306fcf621a6ce062f2f8f885544415db593a0debaead5d370b18`. Khung đầu có cache chậm hơn 0,32 ms. Chênh lệch warm phụ thuộc việc gần như cả cảnh đứng yên.

Video dùng testsrc2 H.264 một giây, 24 FPS. Mỗi lần đo bốn khung gồm khởi động FFmpeg, đọc clip, đổi kích thước, chuyển thành PNG và URL. Tổng chuỗi URL giảm từ 10.514.312 xuống 985.916 ký tự cho 24 khung. Proxy giảm độ phân giải chỉ trong preview. Đã so khung xuất khi đổi qua lại giữa full và quarter với ảnh giải mã đầy đủ. Các phép đo không bao gồm phát UI hoặc mã hóa video hoàn chỉnh.

Electron so với CPU trên mẫu adjustment lồng cho sai khác tuyệt đối trung bình 0,1111/255 mỗi kênh. Điểm nền ngoài nét mực giữ nguyên. Bộ kiểm thử cũng đối chiếu Worker với fallback cho mask và kiểm tra chuyển đổi độ phân giải, WebP động cùng Undo/Redo.

Trong cùng phiên, WebGL2 của Electron báo ANGLE qua Mesa Intel UHD Graphics. Không suy từ đó ra hiệu năng VFX GPU hay khả năng encode. VAAPI khởi tạo thất bại. Một lượt chẩn đoán bổ sung khi đang biên dịch mở và đóng ba lần 32 PNG 4K độc lập bằng tests/perf/sparse.js của #28. Cache ảnh editor trở về 0 mục mỗi lần. Tổng working set tiến trình do Electron báo vẫn khoảng 2.464 MiB sau lần ba, so với 1.011 MiB trước khi mở. Tổng này có thể đếm lặp bộ nhớ chia sẻ. Cần đo PSS sau khi nghỉ lâu và tách riêng cache Chromium trước khi kết luận nguyên nhân.

## CPU export and repeated 4K projects · #28 · 2026-12-24

Linux, Node 26.13.1, system FFmpeg n9.1, same machine, default libx264 settings. Three interleaved runs per version and case in fresh processes, comparing 57c5c04 with #28. Run `node tests/perf/matrix.mjs D` and substitute A–G. The baseline used the same file-hash instrumentation. Entries show the median before → after. A–E measure 30 frames at 30 fps, with one cold frame and 29 warm samples. Warm p99 is the maximum of 29 samples. RSS is the Node high-water mark including fixture creation, excluding FFmpeg.

| Case | Cold ms | Warm p50 ms | Warm p95 ms | Warm p99 ms | RSS MiB |
|---|---:|---:|---:|---:|---:|
| A · 50 rotating | 291 → 240 | 2.88 → 2.61 | 3.10 → 3.03 | 3.12 → 5.67 | 112 → 114 |
| B · 80 static, 20 rotating | 542 → 477 | 1.19 → 1.17 | 1.56 → 1.61 | 1.82 → 3.82 | 138 → 138 |
| C · 200, IK, pin, mesh, mask | 1052 → 926 | 0.73 → 0.77 | 7.16 → 6.71 | 9.87 → 8.18 | 159 → 152 |
| D · 500, five moving groups | 2623 → 2375 | 22.07 → 16.25 | 24.50 → 18.03 | 36.17 → 25.01 | 229 → 220 |
| E · 32 independent sparse 4K PNGs | 683 → 607 | 0.120 → 0.119 | 0.202 → 0.217 | 0.369 → 0.315 | 197 → 196 |

| 1080p export | Total ms | Render ms | Pipe ms | RGBA writes | RSS MiB | MP4 bytes |
|---|---:|---:|---:|---:|---:|---:|
| F · 300 frames, 10 s AAC | 2474 → 2168 | 653 → 592 | 1699 → 1478 | 300 → 300 | 120 → 121 | 204260 |
| G · 900 frames, 30 s with holds | 5745 → 4443 | 619 → 491 | 5033 → 3118 | 900 → 130 | 114 → 114 | 141512 |

All six hashes per case matched for A–E raw RGBA and F–G entire MP4 files. ffprobe decoded all frames. G sent 1.00 GiB instead of 6.95 GiB and completed 22.7% sooner. Timings include FFmpeg flush and the capability check. F used no hold expansion. The change in its pipe time may reflect load. A and B had higher worst warm times, C a higher median, and E a higher p95. These data do not establish a general playback rate or a 50% export improvement.

`tests/quality.mjs` compares pan edges with general sampling and sparse filter-0 PNGs with full decoding. `tests/queue.mjs` checks all supported frame rates, trim offsets, hidden intervals, stepped and moving keys, abort and audio. A 76-frame trimmed MP4 was byte-identical with and without hold expansion. `tests/media.sh` exercises the minimal bundled encoders. A separate one-second H.264 comparison kept identical MP4 bytes with 30 writes on the old FFmpeg and 2 on the rebuilt one.

### Electron memory observation

Run `node bundle.mjs` then `node_modules/.bin/electron tests/perf/electron.cjs . sparse`. An isolated Electron window reopened 32 different 3840 × 2160 PNGs, each with 40 × 24 visible pixels, three times. Peak summed process working sets sampled every 100 ms were 2161, 2295 and 2364 MiB. After returning to an empty project and waiting one second, the next 500 ms peaked at 2161, 2291 and 2359 MiB. Editor image entries returned to zero every time. Chromium caches, fixture URLs and shared mappings are included. This observation cannot distinguish delayed reclamation from a leak, or measure VRAM. Electron reported GPU compositing, WebGL and rasterization enabled. VA-API initialization failed. A concurrent package build makes these runs unsuitable for comparing opening speed.

## Two overlay textures · #34

Linux x64, Node 26.13.1. Run `node tests/perf/vfx-overlays.mjs direct` and substitute `cache` for the second mode. Three fresh processes per mode in AB BA AB order after compilation. Each draws 30 CPU frames at 640 × 360 with two synthetic PNG overlays, one zooming. Times exclude hashing and encoding. Direct uses the previous single-frame reuse path. The early baseline during compilation had variable load and is excluded from the paired comparison.

| Median across runs | Direct | Cache |
| --- | ---: | ---: |
| First frame, ms | 106.52 | 109.27 |
| Warm p50, ms | 102.82 | 17.90 |
| Warm p95, ms | 111.58 | 23.41 |
| Peak Node RSS, MiB | 146.0 | 113.8 |

All six RGBA streams produced SHA-256 `f0376426063f13130947cb8a8620aef5f72014b087de93725208cf4dedd973a0`. The first frame slowed by 2.75 ms. These results depend on repeated textures fitting the cache. They do not establish playback or MP4 throughput. The 128 × 72 Electron fixture with a split, crack and SVG displacement differed from CPU by a mean of 0.00369/255 per channel.

### Electron memory after project close

One Linux diagnostic run of `node_modules/.bin/electron tests/perf/electron.cjs . sparse` on Intel UHD with 32 distinct 4K PNGs. Sampled /proc smaps_rollup for the processes reported by Electron. The last PSS samples during the ten-second idle windows after closing each project were 1250, 1227 and 1342 MiB, compared with 412 MiB before opening. After cycle three, the tab held 714 MiB and the GPU process 489 MiB of PSS. The editor image cache returned to zero entries each time. PSS apportions shared pages and includes the fixture. It does not measure VRAM or establish a leak.

## Transparent export on horizontal pans (#38)

Run `node tests/perf/transparent.mjs` three times per revision with Node 26.13.1 on Linux. The baseline uses the same script copied to 1c9f764. This CPU benchmark composites 30 frames at 1280 × 720 with a static translucent backing and a moving copy of the same 1024 × 576 PNG. It excludes VP9 encoding. Values are medians across runs.

| Renderer | First frame ms | Warm median ms | Warm p95 ms | Peak RSS MiB |
| --- | ---: | ---: | ---: | ---: |
| General sampler | 207.36 | 28.13 | 46.27 | 85.14 |
| Two samples on one row | 171.63 | 19.34 | 25.90 | 82.55 |

All six runs produced the same full RGBA SHA-256 digest, `235cad133b4adb54444d61f801a207a1a8114d6a76dd3e34f75063e989440ace`. The optimization applies at native scale with integer vertical placement, normal blending and no active mesh or matte. Rotated or scaled artwork still uses the general sampler. RSS is process-wide and fluctuates between runs.
