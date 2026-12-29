# Kiểm tra hiệu năng đợt P0

## Clip khi xuất CPU · #15

Trong renderer.js, mỗi mẫu từng gọi Array.some và tạo tọa độ tạm cho từng khung cắt của composition. Phép biến đổi affine cho phép xét các giá trị cực trị của tâm pixel trên hình chữ nhật ứng viên, kể cả khi xoay. Nếu toàn bộ nằm ngoài một cạnh, bỏ lớp. Nếu nằm trong, bỏ kiểm tra cạnh của khung đó. Các khung giao một phần vẫn được kiểm tra ở từng tâm pixel, giữ cạnh phải và dưới mở. Không thay đổi quy tắc lấy mẫu màu hoặc cache.

tests/quality.mjs đối chiếu 90 ca với phép cắt từng pixel độc lập, gồm mesh, blend, clip xoay lồng nhau, dịch nửa điểm và độ phân giải khác. tests/perf/clip.mjs tách riêng bước ghép CPU.

Mốc gốc là bddd231, Linux x64, phiên bản 0.7.0-preview.1. Phạm vi đã đo gồm dựng ảnh CPU, xuất MP4 và vẽ Canvas 2D có Puppet Pin.

## Đường đi của khung hình

- Trong ui.js, playback dùng requestAnimationFrame và giới hạn tốc độ theo tùy chọn. draw gọi framePose trong engine.js để nội suy, ghép bind và tính ma trận thế giới qua Stretchy Studio. composite.js xây dựng drawList, gồm lớp con, mask theo thời gian, mesh, pin, matte và các mẫu motion blur. Đây là đường dựng pose. Cần đo riêng thao tác kéo IK.
- imageFor giữ ảnh theo nguồn. pinnedImage biến dạng vùng ảnh trên CPU. canvas-stage.js ghép Canvas 2D và giữ phần đầu danh sách lệnh vẽ ổn định. preview.js dùng WebGL2 khi khả dụng cho khung xem layer. Việc này chưa chứng minh toàn bộ scene được dựng trên GPU.
- main.cjs gửi project sang render-worker.js, qua backend.js tới encode trong renderer.js. renderFrames tạo các khung theo FPS, cache ảnh trong danh sách đang dùng và một nền. FFmpeg nhận RGBA qua stdin, tiến trình duy trì trong suốt video. Lệnh ghi đợi callback trước khi bộ đệm được dùng lại. Chưa có hàng đợi nhiều khung.
- Trước đợt này, pixels.js gọi FFmpeg và dùng tệp tạm cho mỗi lần giải mã nguồn mới. Không thấy giải mã lại mọi PNG trên từng khung ở hai ca thử. Khi lớp ẩn rồi hiện, ảnh có thể bị loại khỏi Map và cần giải mã lại.

## Chỗ đã sửa

### Bộ đệm PNG · #16

Khi xuất, renderer.js đã biết số byte sau giải nén của PNG RGBA đơn giản. Dùng một chunk vừa đủ cộng một byte để zlib không nối lại nhiều chunk. Vẫn giới hạn đầu ra theo kích thước đã kiểm tra. Chỉ giải phóng sớm ArrayBuffer của zlib khi đã sao chép vùng alpha, từ 1 MiB và runtime hỗ trợ transfer. Ảnh giữ nguyên kích thước, ảnh từ decoder tùy chỉnh và dữ liệu trả qua decodeRaster không bị tách bộ nhớ.

raster-data.js so sánh hàng Buffer dài 2–64 KiB với hàng số 0 để bỏ qua hàng rỗng. Vẫn dò alpha khi có RGB ẩn hoặc dùng mảng trình duyệt. Chi phí cố định thêm 64 KiB trên mỗi tiến trình Node nạp module.

| Nguyên nhân | Tệp | Xử lý và giới hạn |
|---|---|---|
| Khởi chạy FFmpeg cho từng PNG ở khung đầu | renderer.js | Dùng zlib của Node, kiểm CRC và chiều dài, lọc ngược các dòng PNG 8-bit RGBA đơn giản, tối đa 16.777.216 pixel. Ảnh khác và runtime thiếu crc32 dùng đường cũ. |
| Giữ nhiều vùng trong suốt và sao chép cả ảnh khi có pin | renderer.js, deformation.js | Lưu vùng alpha khi diện tích dưới 80% ảnh. Lấy mẫu ở hệ tọa độ gốc cho mesh và matte. Vùng pin chừa biên theo độ dịch và nội suy song tuyến tính. Vẫn giải mã toàn ảnh lần đầu. |
| Tạo canvas và đọc lại ảnh nguồn mỗi lượt vẽ | ui.js | Tái dùng bề mặt theo thứ tự vẽ với Image bất biến. Khôi phục vùng sạch trước mỗi warp. Hạn mức 64 MiB tính theo RGBA của canvas và hai vùng pixel, chưa gồm chi phí trình duyệt. Dùng đường cũ cho canvas khả biến, preview riêng của lớp được chọn hoặc khi vượt ngân sách. |

FFmpeg đóng gói liệt kê libx264 và libx265, chưa có encoder GPU tương ứng. Sandbox không có /dev/dri. Chưa xác nhận phần cứng Electron trên desktop. Xem [kết quả](PERFORMANCE_RESULTS.md) và [việc tiếp theo](PERFORMANCE_ROADMAP.md).

## Đợt 2

renderer.js trước đây sao chép cả nền dù khung đứng yên. Nay chỉ đọc lại buffer nếu commonPrefix bao phủ trọn hai danh sách và fade giống nhau. Vẫn đánh giá drawList, giữ nguyên số lần gửi FFmpeg, chờ ghi xong mới thay đổi buffer. Pin, matte, clip và lệnh dynamic bị loại theo sameDraw. tests/quality.mjs đối chiếu với full redraw, tests/perf/stream.mjs đo RGBA và MP4.

home.js thêm Auto, 33% và 12,5% vào cài đặt hiện có. ui.js đo thời gian draw đồng bộ khi phát. Auto hạ một mức sau 5 lần liên tiếp vượt 105% ngân sách, tăng sau 90 lần dưới 40%, nghỉ một giây sau mỗi lần đổi. Masking và khi dừng Auto giữ độ phân giải đầy đủ. Mặc định vẫn là 100%. Chưa đo độ trễ GPU hay cập nhật khi kéo đối tượng.

## Đợt 3 · #9

- renderer.js từng bỏ ảnh ngay khi ra khỏi danh sách lệnh vẽ. Với mask luân phiên, ảnh cũ phải giải mã lại mỗi khi quay về. Giữ tối đa 128 ảnh tạm ẩn theo thứ tự sử dụng, giới hạn 16 MiB dữ liệu RGBA ngoài các lớp đang dùng. Giải phóng khi kết thúc lượt xuất. Ảnh vượt ngân sách được bỏ ngay khi ẩn. Bộ nhớ tổng có thể tăng ở cảnh nhiều nguồn khác nhau. tests/quality.mjs kiểm tra pixel, số lần giải mã và loại ảnh cũ.
- composite.js từng duyệt danh sách lớp cho từng matte. Tạo Map khi gặp matte đầu tiên, giới hạn trong lần gọi drawList hiện tại để tránh giữ liên kết cũ sau chỉnh sửa. tests/perf/reuse.mjs đo riêng chi phí lập danh sách.

## Đợt 4 · #11

- renderer.js dùng giới hạn vùng ghép từ khung trước để khôi phục phần nền bị che. Dựng lại toàn bộ tiền cảnh theo thứ tự cũ. Nếu thay nền hoặc fade toàn màn hình thì giữ đường đầy đủ. animation.js dùng tìm kiếm nhị phân trên maskKeys được kiểm tra thứ tự khi mở.
- canvas-stage.js giữ các khung trong RAM theo giới hạn riêng, mặc định tắt. Kiểm tra ma trận viewport và từng lệnh vẽ, dùng ID yếu cho ảnh và bỏ qua pin, clip, matte, ảnh đang sửa. Giới hạn là ước tính, chưa gồm chi phí driver. ui.js chỉ duyệt các hàng timeline nhìn thấy. preview.js đếm lượt tải texture và vẽ của khung xem layer.
- mask-jobs.js phân phối yêu cầu độc lập cho tối đa hai Worker. Cùng canvas luôn chờ thao tác trước. Khi Worker lỗi, đọc lại pixel vì vùng nhớ cũ có thể đã chuyển đi.
- main.cjs và export-queue.js xếp snapshot từ IPC, một tác vụ chạy và tối đa ba chờ. render-worker.js truyền tín hiệu hủy cho renderer.js. backend.js kiểm tra tệp tạm trước khi đổi tên. preload.cjs chỉ chuyển sự kiện trạng thái cho export-panel.js.
- video-encoding.js liệt kê encoder rồi thử mã hóa ba khung thật bằng FFmpeg đang dùng. home.js và library.js lưu cài đặt trên máy. CPU mặc định, không tự đổi encoder. Các thử nghiệm tài nguyên, độ trễ và giới hạn được ghi ở PERFORMANCE_RESULTS.md.

## Interactive frame pacing · #21

Resetting the frame limiter on every draw discarded the remainder between monitor refresh and the selected FPS. At high refresh rates a 60 FPS cap could yield only 48 draws per second. The playback loop in src/ui.js advances a fractional deadline and resets after a long stall. The project clock remains based on elapsed time.

Timeline pointer events previously performed a full synchronous draw for each sample. The editor now snapshots snap targets, keeps the latest position and schedules one paint per animation frame. Auto adjusts the preview during slow scrubs. Release, cancellation and window blur clear pending work and restore the paused preview. Masking stays at full resolution.

## VFX · #30

- src/vfx.js từng trộn lại cả ảnh sau mỗi hiệu ứng kể cả khi kết quả thay thế hoàn toàn đầu vào. Bỏ lượt trộn thừa khi không có mặt nạ. Blur xử lý alpha trước và dùng lại bộ đệm ngang trên các kênh màu.
- src/composite.js, src/vfx.js và src/ui.js so sánh tham số đã nội suy, transform, blend và opacity của các hiệu ứng tĩnh. Dùng lại bộ đệm nền hiện có. Tránh lưu tham chiếu Inspector làm chữ ký so sánh. Vẫn vẽ lại khi tô, dùng pin, matte, hạt, video, nguồn mask ngoài hoặc hiệu ứng phụ thuộc thời gian.
- src/project-files.js lưu một bản media theo nội dung cho các lớp dùng chung trong project thư mục. src/vfx-assets.js tách vị trí đọc video theo hiệu ứng, chia sẻ lần đọc đang diễn ra nếu khớp nguồn, tốc độ và nhóm khung.
- Kiểm tra bằng tests/vfx.mjs, tests/vfx-media.mjs, tests/vfx-bench.mjs và tests/perf/vfx.js. Xem số đo trong [kết quả](PERFORMANCE_RESULTS.md).

### Video và composition lồng

- Trong src/vfx-assets.js và src/vfx-media.js, số lô từng được giới hạn theo vị trí đọc. Khi có nhiều hiệu ứng, kích thước lô thay đổi theo độ phức tạp hình. Mỗi bộ đệm LRU mới giữ tối đa 128 lô và 64 MiB theo ước tính hai byte cho mỗi ký tự URL. Mỗi vị trí phát có thể giữ thêm một URL hiện tại. Con số này chưa bao gồm RAM của tiến trình giải mã, kết cấu GPU và các khung đang dùng.
- src/ui.js truyền tỉ lệ preview vào bộ đọc video. FFmpeg thu nhỏ sau giải mã và trước nén PNG. Ảnh vẫn giữ tỉ lệ và tọa độ khi đặt tự do hay Fit to comp. Trình xuất luôn dùng nguồn gốc. Xóa bộ đệm khi đóng project và khi xóa RAM preview.
- src/composite.js, src/canvas-stage.js, src/renderer.js và src/vfx.js giữ riêng nhóm có adjustment để màu không xuyên qua vùng trong suốt. Không dùng lại cache qua biên nhóm. Các nhóm này cần thêm bộ đệm theo kích thước đầu ra và độ sâu lồng.
- Kiểm thử bằng tests/vfx-media.mjs, tests/vfx.mjs, tests/perf/vfx.js và tests/perf/vfx-4k.mjs. Xem số đo và giới hạn trong PERFORMANCE_RESULTS.md.

## Held frames, horizontal pans and sparse RGBA · #28

- The export cache already avoids repainting identical frames. The raw pipe still carried 6.95 GiB for case G. `src/export-holds.js` maps track intervals and layer cuts to output ticks, including stepped keys, trimmed starts and the last frame. It caps each gap at two seconds and the filter at 64 terms. The plan is used only when at least 20% of frames can be omitted from the pipe. The renderer checks each omitted tick against its existing draw-list equality test. FFmpeg sets presentation timestamps and expands the holds at project FPS after colour conversion.
- `src/video-encoding.js` checks for setpts and fps. `packaging/media.sh` includes both in FFmpeg. `packaging/builder.cjs` includes the planner. Existing minimal FFmpeg builds keep full streaming. H.264 and H.265 CPU paths qualify. Hardware encoders, scenes, nested compositions, animated masks, pins, motion blur and mattes keep full streaming. The same snapshot, temporary output, ordered writes, cancellation and audio trim are used.
- The inverse sampler in `src/renderer.js` evaluated four bilinear taps on native-size horizontal pans even when the vertical fraction was exactly zero. Two taps suffice in that case. Partial clips, fractional vertical placement, mesh, non-normal blend and mattes use the general sampler.
- A 4K PNG was compacted in memory before scanning for alpha, even if only a few rows contained ink. The export decoder now passes the PNG row stride to `src/raster-data.js` for large RGBA images using filter 0 throughout. It copies just the bounded rows for sparse images. Mixed filters and full-image decoding retain the original implementation. Image coordinates, project format and preview quality are unchanged.

### Kiểm tra kết hợp VFX · #28 và #30

Trong src/renderer.js, panRows chỉ dùng cho nền đục. Khi dựng đầu vào hiệu ứng riêng, bộ ghép ghi RGBA thẳng và giữ alpha gốc. src/export-holds.js bỏ qua lịch giữ khung khi có lớp điều chỉnh hoặc hiệu ứng, vì timeline transform tĩnh vẫn có thể sinh hạt mới ở mọi khung. tests/queue.mjs kiểm tra hai điều kiện này độc lập với nhánh VFX.

## Repeated overlay textures · #34

The CPU renderer kept only the last decoded overlay. Two alternating PNG sources caused two inflations on every frame. The new per-render LRU in src/renderer.js holds up to 64 entries and 16 MiB of decoded buffers for project textures. It keeps original transparent margins for positioning. The last frame and active effects may hold more memory. Video frames still use the existing reader. src/vfx-assets.js also reuses the initial desktop import batch at 24 FPS. tests/vfx-media.mjs checks decode counts and RGBA equality.

## Closing sparse 4K projects with changing sources (#40)

Run `./build-web.sh`, then run each command in a separate Electron process on the same machine.

```sh
node node_modules/.bin/electron tests/perf/electron.cjs . sparse
node node_modules/.bin/electron tests/perf/electron.cjs . sparse-changing
```

Each of three cycles generates 32 PNGs at 3840 × 2160. A 40 × 24 patch moves between layers and keeps the same position across cycles. The changing set uses a different green value each cycle. Both modes recreate the PNGs and release the fixture scene before the ten-second idle period. The harness retains source fingerprints to check that the control has 32 unique sources and the changing mode reaches 96. It checks for zero editor cache entries after switching to an empty project and again after idle.

On Linux, compare the last `pssMiB.idle1`, `idle2` and `idle3` samples. PSS apportions shared pages between processes. GPU process PSS covers host memory mappings. Device memory needs a separate measurement. `peakMiB` sums working sets, which can double-count shared pages.

Medians of three runs per mode, Electron 45 on Linux with Mesa Intel UHD, MiB rounded to integers.

| Sources | Initial PSS | After cycle 1 | After cycle 2 | After cycle 3 | Final tab | Final GPU process |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Same | 246 | 1194 | 1409 | 1405 | 854 | 407 |
| Changing | 336 | 1193 | 1418 | 1419 | 869 | 407 |

Final PSS ranged from 1317 to 1408 MiB with the same sources and 1323 to 1420 MiB with changing sources. All 18 closes emptied the editor cache. Different starting PSS and overlapping ranges limit conclusions about source reuse. Three cycles cannot establish a leak or attribute the residual to one cache. The older fixture retained URLs and only generated the images once, so use the new control for comparisons.

Separately, leaving VFX via Home bypassed the inspector refresh. That kept the preset preview, sliders and drop callbacks alive. Project teardown now clears them along with the easing control. Run the Electron test above with `vfx` to exercise this path. The sparse fixture switches directly between projects and does not measure savings from the Home fix.
