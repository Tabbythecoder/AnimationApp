# AnimationApp · Bản lưu tiến độ 0.7.0-preview.1

## Bàn giao tối ưu · chuẩn bị v1.5.0

- PR #10 và #12 đã merge vào main, mốc 42f2df8. PR #14 trên nhánh perf/13-preview-range chứa commit 31f1d69 cho Issue #13. Kiểm tra CI và chờ duyệt PR #14 trước khi merge. Chưa phát hành v1.5.0.
- PR #14 thêm dựng trước Work Area, đoạn giữa các key đã chọn, thanh cache và tests/perf/matrix.mjs. Bật RAM preview trong Settings, tạm dừng ở Animation rồi dùng Cache Work Area. Tối đa 256 khung theo ngân sách. Bỏ qua pin, matte, composition lồng và nguồn chưa giải mã khi dựng trước.
- Đã chạy ./build-web.sh, npm test, Zen headless frames, home, tools, pins, many, đóng gói Linux, tests/package.sh, checksum, Electron X11 và Wayland. Dùng lại FFmpeg đã biên dịch. 42 lượt đo A–G so sánh hai mốc 39ebe57 và 7f07502, không phải số đo tăng tốc của PR #14.
- Tiếp tục theo [bảng 16 phase](docs/PERFORMANCE_ROADMAP.md) và [kết quả](docs/PERFORMANCE_RESULTS.md). Ưu tiên Issue #11 về thời gian chờ FFmpeg và RAM, kiểm tra GPU thật, scrub thích ứng, cache lớp động, so sánh thời gian F/G và Windows thực. Cảnh 500 lớp còn p99 gần 50 ms. Chưa đủ điều kiện xác nhận toàn bộ 16 phase. Khi sẵn sàng làm PR SemVer và thực hiện quy trình phát hành trong CONTRIBUTING.md.


Đây là bản thử, chưa đạt toàn bộ tiêu chí nghiệm thu. Dùng `./start` hoặc mở `browser.html` để chỉnh, sau đó dùng `./manga render scene.json phim.mp4` để xuất. Xem README để biết các yêu cầu chạy. Không cài Python, CUDA hay tải model trong đợt này.

## Đợt Home và Workspace 0.7

- Home dùng hết cửa sổ, hỗ trợ thu gọn thanh bên, ghim, tiếp tục dự án, Grid/List, thả ảnh hoặc JSON và tạo dự án từ ba mẫu. Ảnh thu nhỏ dùng cùng bộ ghép hình với Workspace. Logo Home, nút Home trong Workspace, Electron, favicon và shortcut Linux dùng chung `motion-manga.png`.
- Đã kiểm tra cửa sổ Electron ẩn với hồ sơ tạm ở 1280 × 720, 1920 × 1080 và 2560 × 1440. Cột giữa rộng tương ứng khoảng 870, 1372 và 2012 px khi mở thanh bên. Đã thử tạo dự án Shorts, mở lại từ ảnh thu nhỏ và mở JSON từ bộ chọn tệp. Khi thu gọn và mở rộng thanh bên, 84 khoảng giữa các lần gọi requestAnimationFrame đạt khoảng 60 lần/giây. Đây là số đo giao diện Electron ẩn. Chưa đo tốc độ hiển thị trên màn hình vật lý. Ảnh chụp và log ở `work/home-ui/`.

- Home, Projects, Settings và Learn dùng home.js cùng library.js. Desktop dùng desktop-projects.js và file-worker.js. CLI và desktop cùng đọc/ghi qua project-files.js. Không chuyển đổi hàng loạt dự án cũ. Mở JSON nhúng hoặc scene.json của dự án di động. Đường dẫn tương đối trỏ vào assets. Không cần thư viện mới.
- Mỗi composition con nằm trong layer.comp. Undo/redo và lưu dùng gốc, còn điều khiển playhead dùng composition đang mở. Các hiệu ứng dùng chung drawList. Xem README để biết giới hạn của pin, mask và audio. Kiểm tra thêm chất lượng chuyển động trên tranh thật, đặc biệt khi chồng nhiều hiệu ứng.
- Đã chạy Home → tạo → nhập → tách Bézier → pivot và parent → key → lưu → Home → mở lại → xuất. Zen dùng IndexedDB và tải JSON. Electron với hồ sơ tạm dùng thư mục thật, đường dẫn hộp thoại tự chọn bằng mã kiểm thử. FFprobe giải mã đủ 24 khung H.264 2228 × 1080 ở 24 fps. WebGL 2 tạo được context. Có cảnh báo VA-API. Chưa xác nhận tăng tốc phần cứng.
- Dựng lại từ cùng thư mục bằng CLI cho MP4 trùng từng byte với desktop. Khi lặp lại thao tác tách lớp độc lập trên Zen rồi xuất qua CLI, ảnh giải mã có sai khác nhỏ với desktop (PSNR trung bình 70,88 dB).
- Chạy `bash tests/all.sh` và `bash tests/perf/editor.sh work/quality-preview work/quality-preview/studio`. Các bài trình duyệt dùng sự kiện tổng hợp. Thử lưu, phục hồi, xác nhận xóa, relink, nested comp, 10 bài học và 38 thao tác menu. Xem tests/projects.mjs cho kiểm tra pixel và file. Dữ liệu thử nghiệm nằm ngoài gói nguồn.
- Đo trên i5-12450HX, Zen headless Canvas 2D, 1280 × 800, trung vị 3 lượt trước và sau thay đổi chính. bench.json đạt 59,71 → 59,71 fps, PSS đỉnh 629,19 → 627,79 MiB. Cảnh 180 lớp dùng chung một PNG nhỏ, 16 lớp xoay, đạt 59,99 → 60,45 lượt vẽ/giây, mở 92 → 68 ms, PSS đỉnh 679,83 → 624,08 MiB. Bộ đo đếm cả lượt vẽ khi bắt đầu và dừng. Không dùng kết quả này để suy ra FPS cho 180 ảnh 4K riêng biệt. Xem work/quality-preview/studio/{before,after,many-before,many-after}.json.

## Lịch sử bản 0.6 preview.2

- Xem README để dùng menu chuột phải, Learn và các lệnh live inspect, source, layer, trace, propose, accept. Đề xuất là selection và draftCurve trong JSON v1. Không dùng model. Tranh mẫu dựng trong lessons.js.
- Zen Canvas 2D đã chạy qua proposal, tools, context (38 thao tác menu), learn (9 bước), large và rig-ui. Electron WebGL 2 với hồ sơ tạm đã chạy tools và 36 thao tác menu trước khi bổ sung ca nhân đôi và xóa cả nhóm. Dùng sự kiện mô phỏng. Chưa xác nhận GPU phần cứng.
- Ba lượt Zen 1280 × 800 cùng bench.json trước và sau thay đổi chính, lấy trung vị các giá trị trung bình mỗi lượt. Phát 60,01 → 59,67 fps, vẽ 3,26 → 2,96 ms, ghi nét 5,92 → 4,58 ms, vẽ Lasso 5,69 → 4,83 ms. PSS đỉnh trung vị 637,47 → 632,19 MiB. Đây là đo cục bộ, có dao động giữa các lượt. Dữ liệu ở work/quality-preview/features/{before,final}.json.
- Chạy lại bằng `bash tests/all.sh` và `bash tests/perf/editor.sh`. Bộ thứ hai cần Zen, Python với Pillow và ảnh cá nhân cùng bench.json trong work/quality-preview. Ảnh cá nhân không phân phối.

## Đã làm

- Giảm dựng lại timeline, inspector, ảnh nền và thumbnail. Dùng lại bộ đệm Preview, quản lý vòng đời texture. Render FFmpeg theo từng khung, chỉ tính vùng có pixel, giới hạn bộ nhớ bộ mã hóa. Lưu project và xuất qua tệp tạm.
- Mask vẫn giữ nguồn. Preview cập nhật trong lúc kéo. Chỉnh tọa độ khi zoom, hàng đợi lưu nhiều nét, hoàn tác, giữ nét Paint/Clone khi mở lại mask. Tách Wand, Clean, Expand và Contract cho ảnh lớn sang Worker cục bộ, có đường dự phòng.
- Bù biến đổi lúc đổi parent hoặc Pivot tại thời điểm đang xem, giữ key gốc. CLI hỗ trợ `bind INDEX PARENT [MS]` và `pivot INDEX X Y [MS]` sau đường dẫn project. IK một hoặc hai khớp có giới hạn góc, FK qua mốc ±180°. Tối ưu ghi key và nội suy mesh, tiếp tục dùng ma trận và nội suy của Stretchy Studio.
- Đọc project định dạng v1 cũ. Trường `bind` tùy chọn có thể bị bản 0.5 bỏ qua. Lưu bản sao trước khi thử. Việc đổi parent giữ vị trí tại playhead, các thời điểm khác vẫn chịu tác động của parent mới.

## Kiểm thử tới lúc dừng

- Zen headless, Canvas 2D, thao tác con trỏ qua mã kiểm thử với ảnh đen trắng bàn tay và đàn. Đã kiểm tra Lasso, Polygon, Bézier, Brush, Eraser, Magnetic, Wand, bộ lọc, Worker, vẽ bù, Preview trực tiếp và undo/redo. Phóng khoảng 13,7 lần theo pixel nguồn. Ảnh ghép ở tư thế gốc trong ca thử không có sai khác quá 1 mức trên mỗi kênh màu. Bốn nét nhanh trên ảnh 2400 × 1300 giữ đủ cả bốn và undo đúng thứ tự.
- 200 tổ hợp đổi Pivot và parent nhiều tầng, kiểm tra cả sau đọc lại JSON, dung sai 0,002 px. Lỗi cổ tay thẳng hàng cách đích 80 px và lỗi đổi parent nhảy 127,5 px giảm xuống dưới 0,001 px trong hai ca tái hiện. Có kiểm thử lịch sử ổ đĩa, CLI, video và âm thanh.
- Đo sơ bộ cùng bench.json ở 1280 × 800, Canvas 2D. Bản gốc dùng trung vị ba lần, bản giữa đợt dùng một lượt. Phát khoảng 60 → 59,7 FPS, thời gian vẽ 5,48 → 3,06 ms, ghi nét 21,5 → 3,75 ms, PSS đỉnh cả cây trình duyệt khoảng 766 → 680 MiB. Render thử 30 khung 1080p khoảng 6,40 → 1,3 giây. Đây chưa phải số đo cuối trên bản đóng gói.
- Tệp kiểm thử cá nhân và log trong `~/animationapp/work/quality-preview/`, không kèm tranh trong gói phân phối. Bản 0.5 được giữ ở `dist/0.5/`.

## Kiểm tra bổ sung ngày 19/12/2026

- Đã mở bản sao Electron với hồ sơ tạm ngoài sandbox. Preview dùng WebGL 2, qua bài tools với Brush, Lasso, Worker, Paint, Clone và 35 mục lịch sử. Ở tư thế gốc không có kênh màu nào lệch quá 1 mức. Có cảnh báo VA-API, chưa xác nhận tăng tốc phần cứng. Một lượt chạy nhận Enter khi chưa có đường viền và báo “Mark the outline first”. Chạy lại đã qua.
- Zen Canvas 2D qua tools và large. Bài rig-ui dùng sự kiện con trỏ mô phỏng tại 250 ms. Pivot và parent không làm lệch điểm đo, FK quay 90° qua hủy, undo và redo, IK lệch khoảng 0,000022 px. Chuyển Graph, Velocity và Timeline giữ thời điểm xem.
- Bật và tắt cache cho kết quả khớp từng byte ở 36 khung draft gồm ba cảnh với chuyển cảnh và 30 khung 1080p của bench.json. FFprobe giải mã đủ 30 khung H.264 ở 30 fps.
- Ba lượt bench trên Zen 1280 × 800 cho trung vị 59,97 FPS, PSS đỉnh trung vị 641,74 MiB. Render CLI 30 khung 1080p trung vị 1,175 giây. Kết quả cục bộ ở work/quality-preview/recheck/.
- Bốn bài phụ smoke, bridge, composite và package đã qua sau khi sửa so sánh PNG để kiểm tra cả alpha. Chạy sau tests/all.sh bằng `for t in smoke bridge composite package; do bash "tests/$t.sh" || break; done` với Python, Pillow và desktop-file-validate.

## Phần còn dở và thứ tự tiếp tục

### Giới hạn chức năng của bản 0.7.0-preview.1

- [ ] **Mask keyframe** giữ nguyên mask đến mốc kế tiếp. Còn thiếu nội suy đường viền giữa hai mốc.
- [ ] **Puppet Pin** chỉ hỗ trợ một pin trên mỗi lớp ảnh, với độ dịch chuyển tối đa bằng 32% bán kính. Chưa hỗ trợ nhiều pin phối hợp trên cùng lớp.
- [ ] **Motion Blur** lấy mẫu tư thế ở bốn thời điểm. Cần kiểm tra bóng chồng khi chuyển động nhanh. **Pan depth** chỉ mô phỏng chiều sâu bằng hệ số dịch chuyển khi camera pan.
- [ ] **Âm thanh** trong MP4 chỉ gồm soundtrack của composition đang xuất. Chưa trộn âm thanh từ các composition con.
- [ ] **Bản web** lưu và tải project dưới dạng JSON. Muốn xuất MP4 cần dùng CLI hoặc mở project trên desktop.
- [ ] **Ngôn ngữ** mới áp dụng cho các nhãn chính. Một số công cụ và thông báo vẫn dùng tiếng Anh, bài học chỉ có tiếng Việt.

### Kiểm thử còn thiếu theo thứ tự ưu tiên

1. **Khôi phục project.** Đã thử phục hồi autosave thông thường. Cần thử đóng đột ngột trong lúc lưu trên bản đóng gói, mở lại và đối chiếu dữ liệu. Thử thêm project cũ lớn, nhiều trang, lịch sử dài và hủy thao tác.
2. **Thao tác bằng chuột thật.** Các bài tự động dùng sự kiện mô phỏng và chọn sẵn đường dẫn lưu. Cần thử menu layer, kéo keyframe, Graph Editor, easing, timeline, 10 bài thực hành và hộp thoại xuất MP4 trên desktop.
3. **GPU và ảnh lớn.** WebGL 2 khởi tạo được nhưng có cảnh báo VA-API. Chưa xác nhận tăng tốc phần cứng. Bài đo 180 lớp dùng chung một PNG nhỏ. Cần đo lại ba lượt trên bản đóng gói với nhiều ảnh 4K riêng biệt, theo dõi FPS, RAM và bộ nhớ GPU khi mở, phát và đóng project. Chưa xác nhận đạt 60 FPS với tải này.
4. **Chất lượng hình ảnh.** Kiểm tra viền alpha, hở nền khi xoay và mask kết hợp biến dạng. Clip đo hiệu năng còn đường tách tay thô và nền chưa vẽ bù xong. Hoàn thiện đoạn manga trong giao diện rồi đối chiếu từng khung MP4 với preview.

## Chạy lại

Từ thư mục dự án, chạy `bash tests/all.sh` để kiểm tra và đóng gói. Với Zen hoặc Firefox cục bộ, đặt TEST_BROWSER nếu cần. Dùng `node bundle.mjs` trước các bài headless để tạo bundle kiểm thử cục bộ. Chạy riêng từng lệnh để tránh cạnh tranh tài nguyên.

```sh
D=work/quality-preview
node tests/perf/headless.mjs . "$D/Guitar.png" "$D/tools" tools
node tests/perf/headless.mjs . "$D/Guitar.png" "$D/large" large
node tests/perf/headless.mjs . "$D/bench.json" "$D/ui-after" bench 3
node tests/perf/cpu.mjs . "$D/bench.json" "$D/cpu-after" 3
node tests/perf/rig.mjs .
node tests/perf/headless.mjs . "$D/bench.json" "$D/rig-ui" rig-ui
```

## Đợt 1 · Character Workspace · Issue #7

Ngày 19/12/2026, từ main 3309c95, nhánh feat/7-character-workspace. Vẫn là project v1, phiên bản 0.7.0-preview.1. Xem [bảng khảo sát, tệp và hướng dẫn](docs/character.md). Không thay đổi upstream. Công cụ không cần tải model hay gửi ảnh.

- Đã chạy nhập ảnh → Character → phân tích vùng mực, chọn thủ công hoặc nhận nhiều mask từ Live → duyệt → tạo layer → đề xuất và áp rig → thử và ghi key → lưu → mở lại → MP4. Dùng lớp làm khớp. Thử hai nhân vật, khóa ID, khớp gập, từ chối parent vòng và từ chối thao tác Live đã cũ.
- Chạy `./build-web.sh && npm test` (29 test lõi cùng UI, CLI Live, video) và `bash tests/perf/editor.sh work/quality-preview /tmp/animation-editor`. Zen qua 10 bài, gồm Character, Worker và fallback. So RGBA ở kích thước nguồn khớp từng byte trên mẫu PNG tổng hợp. Tại các khung 0, 12, 24 của MP4 draft 640 × 360, sai số xám trung bình so với preview sạch lần lượt 0,069, 0,071 và 0,068 trên thang 255. Chỉ đo ba khung. Có thử Ctrl+Z/Y, con trỏ tổng hợp và bố cục 1280 × 720, 1366 × 768, 1920 × 1080, 2560 × 1440.
- Để thử riêng, tạo thư mục tạm rồi chạy `python tests/sample.py /tmp/sample.png`, `node bundle.mjs`, `node tests/perf/headless.mjs . /tmp/sample.png /tmp/actor character` và `bash tests/perf/character-video.sh /tmp/actor` sau build-web. Cần Pillow, Zen hoặc TEST_BROWSER. Bộ editor đầy đủ cần fixture bên ngoài. Không đưa tranh riêng vào repo.
- Đo sơ bộ tests/perf/cpu.mjs trên cùng cảnh tổng hợp 320 × 180, ba khớp, 500 ms, ba lượt. Trung vị render tăng từ 283 ms lên 295 ms, cần đo thêm trên cảnh lớn. Không suy ra FPS hay mức tăng tốc GPU.
- Đã chạy tests/all.sh, smoke, bridge, composite, package, sau các chỉnh sửa cuối chạy lại npm test, editor và đóng gói với FFmpeg vừa dựng. Trong dist/production có AppImage, DEB, Arch, mã nguồn media và linux.sha256. tests/installed.mjs chạy X11 và Wayland trên linux-unpacked với hồ sơ tạm, PATH không có công cụ ngoài. CLI riêng kết nối bản cài, đề xuất hai vùng, áp rig, lưu và xuất MP4. Đã thử khôi phục manifest bị cắt, chưa ngắt nguồn thật khi ghi.

### Chưa hoàn tất và cần kiểm thử tiếp

1. Bổ sung trạng thái từng bước, kiểm tra tiếng Việt, thao tác thật và lịch sử khi đổi composition hoặc xóa nguồn giữa lúc duyệt. Kiểm tra tách nhiều nhân vật cùng nguồn, mask mềm, nét mảnh, screentone, ảnh bán trong suốt, độ kín viền khi xoay trên tranh được phép. Kiểm tra RAM khi có nhiều mask 4K. Mức chi tiết đang giới hạn số vùng, chưa nhận diện được giải phẫu.
2. Chưa có model phân đoạn hoặc inpainting cục bộ. Tiếp tục Đợt 2 với dữ liệu vá không phá hủy, overlay vùng hở, template rig, ràng buộc và chẩn đoán Work Area. Hiện chỉ có Paint/Clone, liên kết theo vai trò và kiểm tra ở playhead.
3. Giữ nguyên các giới hạn cũ về một pin, mesh dải, mask Hold, âm thanh nested và web export. Các Đợt 3–6 chưa nghiệm thu. Kiểm tra Windows thật sau CI và so video nhiều khung hơn trước phát hành. Không công bố bản phát hành trong đợt này.
