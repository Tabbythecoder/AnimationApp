# Character Workspace · Theo dõi tiến độ

Khảo sát 0.7.0-preview.1 trước Issue #7, commit 3309c95.

| Phạm vi | Phân loại | Bằng chứng và việc cần làm |
|---|---|---|
| Nhập ảnh, lưu JSON và thư mục, lịch sử, Live snapshot, MP4 | Đã hoàn thành cho luồng cơ bản | browser, project-files, archive, live-client, renderer |
| 01–03 Nhân vật và mask | Đã có nhưng cần nâng cấp | Masking, outline và Live duyệt từng mask. Chưa có nhóm đề xuất theo ID nhân vật |
| 04–05 và 13 Vá ảnh, rig, kiểm tra | Đã có nhưng cần nâng cấp | Paint, Clone, FK, IK, pivot, bind, Check Gap. Cần kiểm tra cả Work Area |
| 06–07 Mesh và Puppet Pin | Đã có nhưng cần nâng cấp | Dải ngang và một pin mỗi lớp |
| 08–10 Vật lý, timeline, preset | Đã có nhưng cần nâng cấp | Secondary motion, graph, key, preset. Thiếu mô phỏng bước cố định và nội suy mask |
| 11–12 Camera phối cảnh và stack VFX | Chưa có | Hiện có pan depth, matte, blend và motion blur |
| 14–16 Giao diện, hiệu năng, xuất | Đã có nhưng cần nâng cấp | Panel, WebGL, Canvas, Worker, FFmpeg. Cần đo nhiều ảnh 4K, trộn audio con và hàng đợi |
| Phân đoạn ngữ nghĩa, dự đoán khớp, inpainting bằng model | Phụ thuộc công nghệ bên ngoài | Model tùy chọn. Không tự tải hoặc gửi tranh |

## Tiến độ thiết lập · #36

Trong **Nhân vật**, mở **Tiến độ thiết lập** để xem mười bước riêng cho từng nhân vật. Có thể tách bằng tay và bỏ qua phân tích. Khi duyệt lớp và khớp, hãy kiểm tra cả ảnh gốc lẫn bản xem thử. Nguồn bị mất hoặc đề xuất xung đột sẽ hiện **Có lỗi**.

Sau khi kiểm tra phần nền lộ ra, chọn **Đã kiểm tra vùng vẽ bù**. Nếu có lần tách mới trên cùng nguồn hoặc thao tác Paint, Clone liên quan, ứng dụng nhắc kiểm tra lại. Đây là xác nhận thủ công. Lưới mới tạo trên một phần các lớp cũng cần kiểm tra. Các bước tùy chọn không chặn việc xuất video.

Khi áp dụng chuyển động thử, ứng dụng ghi nhớ lớp và thời điểm ba khóa xoay. Nếu xóa khóa hoặc đổi liên kết cha, bước tương ứng sẽ cần kiểm tra lại. Project cũ có thể thiếu lịch sử xác nhận. Lệnh Live `character-inspect` trả thêm `progress`. Trạng thái đang xử lý và lỗi thao tác chỉ hiện trong giao diện.

## Đợt 1 · Dùng trong app

1. Tạo project và nhập ảnh. Chọn lớp ảnh rồi mở **Character → New character**. Đặt tên trong bảng bên phải. Dùng **Source** để quay về ảnh và tạo thêm nhân vật.
2. Dùng **Analyze character** trên ảnh có các vùng mực rời hoặc các đảo alpha. Basic, Standard, Advanced lấy tối đa 4, 8, 16 vùng lớn. Lưới tìm kiếm tối đa 768 px cạnh dài. Kiểm tra và đặt vai trò thủ công. Ảnh liền nét có thể chỉ cho một vùng.
3. Với tranh phức tạp, chọn Part rồi **Separate parts**. Dùng công cụ Masking và **Add to character**. Có thể chọn thêm vùng. Live cũng gửi được nhiều đường bao cùng lúc.
4. Trong **Review layers**, xem ảnh gốc bên phải canvas và lớp phủ màu trên canvas. Chọn vùng qua tên, đổi tên hoặc vai trò, sắp thứ tự bằng mũi tên, gộp xuống, tách bằng một vùng chọn mới hoặc sửa mask. **Update part** lưu vùng đã sửa. **Accept** duyệt riêng vùng đang chọn. **Accept all** duyệt tất cả. Khi ẩn bớt vùng, **Accept visible** chỉ duyệt vùng hiện. Reset bỏ đề xuất còn chờ. Ctrl+Z/Y hoàn tác và làm lại.
5. **Generate rig** tạo bản nháp liên kết các lớp cùng nhân vật. Chọn Layer, chỉnh Pivot X/Y và Parent, sau đó **Apply rig**. **Edit rig** mở Rigging. **Check gaps** kiểm tra các khớp cha con bằng ảnh tại playhead. **Fill missing areas** mở Paint trên phần ảnh còn lại, có thể chuyển qua Clone.
6. Chọn lớp và góc xoay, bấm **Test animation**. Bản thử dùng bản sao trong bộ nhớ. Bấm **Apply animation** để ghi ba key xoay vào timeline. Nếu key trùng khoảng thời gian, chọn đoạn khác. Lưu dự án, sau đó **Export → Render MP4** trên desktop.

## Giao thức Live

Dùng CLI từ mã nguồn. Với ứng dụng đã cài, thêm `--installed` ngay sau `live`. Xem `./manga live sessions` và chọn `--session UUID` nếu có nhiều cửa sổ. Các lệnh mới đều dùng kênh tệp Live, không mở cổng. Mỗi lệnh lấy snapshot và kiểm tra token, phiên chỉnh sửa và composition trước khi ghi. Nếu có xung đột, đọc lại trạng thái trước khi đề xuất lại.

| Sau `./manga live` | Dữ liệu vào và kết quả |
|---|---|
| `list`, `source @L image.png`, `canvas view.png` | L là ID lớp. Trả về danh sách hoặc ghi PNG mới. Dùng `layer @L current.png` để lấy pixel còn lại sau tách |
| `character-create L "Tên"`, `character-list` | Tạo nhân vật từ lớp nguồn hoặc liệt kê id, name, sourceId và số lớp |
| `character-select C`, `character-inspect C` | C là ID nhân vật. Chọn hoặc đọc kích thước, nguồn, layers, parts, rig và stale |
| `propose-parts C parts.json`, `review-parts C` | Nối danh sách đề xuất hoặc đọc lại. Không cắt ảnh |
| `accept-parts C [P...]`, `reject-parts C [P...]` | P là ID vùng. Bỏ danh sách ID để nhận các vùng hiện hoặc từ chối toàn bộ vùng chờ |
| `propose-rig C [rig.json]`, `inspect-rig C`, `apply-rig C` | Tạo, đọc, duyệt danh sách khớp. Dùng ID lớp đã duyệt |
| `test-rig C [L]`, `inspect-motion C`, `apply-motion C [motion.json]` | Thử xoay, đọc bản thử và tracks, áp bản thử hoặc ghi chuyển động chỉ định. test-rig cũng nhận motion.json thay L |
| `generate-mesh C L`, `inspect-mesh C` | Bật lưới bend và đọc cờ mesh |
| `inspect-coverage C`, `detect-gaps C` | Các cặp khớp tại playhead hoặc chỉ các cặp nghi có khe hở. Trả id, parent, time và status |
| `add-pin C L X Y RADIUS`, `move-pin C L X Y`, `remove-pin C L` | Một pin theo cơ chế cũ. X/Y tính bằng pixel nguồn, độ dịch tối đa 32% bán kính. Xóa pin xóa luôn key pin |

Ví dụ `parts.json` cho ảnh 320 × 180. Mảng 1–64 phần tử, mỗi đường có 3–8192 điểm [x,y] hoặc [x,y,dx,dy] với tiếp tuyến Bézier. Trường parent là chỉ số từ 0 trong cùng lần gửi. Các trường ngoài points có thể bỏ. Danh sách role trong character-data.js. Không gán điểm tin cậy cho phân tích hình học.

```json
[
  {"name":"Hand","role":"Hand Left","points":[[170,94],[198,94],[198,119],[170,119]],"pivot":[171,105],"parent":1},
  {"role":"Forearm Left","points":[[130,92],[175,92],[175,121],[130,121]],"pivot":[131,105]}
]
```

`rig.json` là mảng như `[{"id":"ID_BAN_TAY","parent":"ID_CANG_TAY","pivot":[171,105]}]`. Dùng null để bỏ parent, bỏ trường để dùng đề xuất. `motion.json` có dạng `{"id":"ID_BAN_TAY","angle":8,"duration":500}`, góc theo độ, thời lượng theo ms. Thay các ID mẫu bằng ID trả về. Dùng `live save copy.json` và `live draft preview.mp4` sau khi duyệt.

## Kiến trúc và giới hạn

- character-data.js kiểm tra phần mở rộng v1. character.js quản lý ID, rig, pin và chuyển động. part-proposals.js xử lý mask. character-panel.js kết nối UI với Live. engine.js, ui.js, home.js, style.css, manga, live-client.js và packaging/builder.cjs tích hợp với ứng dụng.
- Mảng characters tùy chọn giữ mask PNG và khớp nháp. Mỗi lớp đã tách mang characterId và role. Vị trí mảng xác định thứ tự vẽ. Không ghi bản chuyển động thử hoặc lớp phủ vào video.
- Ngưỡng alpha mask 128 xác định lớp sở hữu từng pixel. Khi duyệt cùng lúc, vùng đứng trước lấy phần giao. Khi duyệt riêng, vùng duyệt trước lấy phần giao. Giữ alpha nguồn nhưng chưa có chia sẻ biên feather giữa nhiều lớp. Có thể đề xuất cho nhiều nhân vật trên cùng một nguồn trước khi duyệt. Nếu bất kỳ mask nào của nhân vật khác (kể cả vùng đang ẩn) trùng pixel vừa lấy, nhóm đó vẫn được giữ nhưng phải Reset và đề xuất lại. Các vùng chỉ trùng hộp bao vẫn có thể duyệt bình thường.
- Rig dùng lớp làm khớp. Chưa tạo bộ xương giải phẫu độc lập. Chưa có nhiều pin, skinning, AI cục bộ tích hợp, tự phục hồi phần khuất hay quét khe hở toàn Work Area. Không dùng kết quả đo nhỏ để suy ra tải 4K.
