# Motion Manga 0.7.0-preview.1 · AnimationApp

Hướng dẫn bản Preview. Nên lưu một bản sao project cũ.

Ứng dụng dùng các module rig, nội suy, mesh và ma trận của Stretchy Studio. Có thể làm toàn bộ quy trình thủ công khi máy không có Python, CUDA hay model AI. Không có bước tải model lúc khởi động.

## Chạy ứng dụng

Bộ cài desktop đã có Electron và FFmpeg. Trên Linux, có thể mở `AnimationApp-x86_64.AppImage` sau khi cấp quyền thực thi. Để chạy từ mã nguồn, xem [hướng dẫn phát triển](development.md).

Có thể mở `browser.html` trực tiếp trong Chromium để chỉnh sửa ngoại tuyến. Lưu JSON rồi dùng CLI để xuất video. Trình duyệt dùng WebGL 2 cho Layer Preview và tự chuyển sang Canvas 2D nếu không lấy được context WebGL. FFmpeg trên desktop và CLI xử lý định dạng ảnh, âm thanh và mã hóa MP4. JavaScript tính hình học, mask, pose và ghép khung hình.

## Home và dự án

Chọn **Motion Manga** (1080 × 1080), **Cinematic** (1920 × 1080) hoặc **Shorts** (1080 × 1920) để điền sẵn kích thước trong New Project. Bản xem trước thay đổi theo chiều rộng, chiều cao và màu nền. Trên desktop, chọn thư mục ở Save location rồi xác nhận tên tệp hoặc thư mục khi bấm Create.

Thả ảnh PNG, JPEG hoặc WebP vào Home để tạo dự án chưa lưu theo kích thước ảnh đầu tiên. Thả một tệp JSON để mở dự án. Với dự án có thư mục assets, thả `scene.json` trên desktop. Bấm **Ctrl+S** để lưu sau khi chỉnh sửa.

Chọn **Continue last project** để tiếp tục dự án gần nhất. Nhấp phải vào dự án hoặc bấm **⋯ → Pin** để ghim. Nút **Unpin** bỏ ghim. Nút thu gọn ở góc trái và lựa chọn Grid/List được ghi nhớ trên máy. **Settings → General → Reduce motion** tắt các hiệu ứng giao diện. Ứng dụng cũng tôn trọng tùy chọn giảm chuyển động của hệ điều hành.

Trong **Settings → Performance**, dùng **Preview size → Auto** để tự đổi độ phân giải trong lúc phát. **Preview FPS** đặt giới hạn tốc độ xem. Nếu muốn giữ độ nét cố định khi xem, chọn 100%. Masking luôn dùng độ phân giải đầy đủ. Các tùy chọn này chỉ tác động tới khung xem.

1. Chọn **New Project**, đặt tên, kích thước trang, tỷ lệ, FPS, thời lượng và màu nền. Trên desktop, **Create** mở hộp thoại chọn vị trí lưu. Bật **Save as folder** để tạo thư mục mới chứa `scene.json` và `assets/`. Khi di chuyển, chép cả thư mục rồi mở `scene.json`. Nếu thiếu ảnh hoặc âm thanh, chọn lại file có cùng nội dung. Không xóa riêng asset cũ vì bản dự phòng có thể còn dùng.
2. **Open Project** mở cả JSON v1 nhúng ảnh. Home chỉ đọc danh sách gần đây cùng ảnh thu nhỏ và thông tin đã lưu. Projects cho phép tìm tên, sắp xếp và mở menu ⋯. Rename thay tên trong dự án, giữ đường dẫn. Duplicate trên desktop cần chọn đích mới. Delete có xác nhận, đưa file JSON vào thùng rác và giữ asset cùng bản dự phòng. Folder mở trình quản lý tập tin.
3. **Ctrl+S** lưu vào dự án hiện hành. **Ctrl+Shift+S** lưu thành bản khác. File → Save as folder lưu dạng thư mục. Khi lưu thành công, thanh trên đổi từ Unsaved sang Saved. Trên web, Ctrl+S ghi bản cục bộ trong IndexedDB của hồ sơ trình duyệt. File → Download JSON để lấy tệp độc lập. Bản web chỉ mở JSON nhúng tài nguyên. Dùng desktop để mở dự án dạng thư mục.
4. **Home → Recover** lấy lại bản autosave. Sau khi khôi phục, chọn Save để lưu ra tệp mới. Desktop ghi tệp tạm trước khi đổi tên, giữ bản trước ở đuôi .bak. Đã có kiểm tra xung đột khi mốc sửa đổi trên đĩa thay đổi. Giữ bản sao riêng trước khi chỉnh sửa dự án quan trọng.
5. Home → **Learn** có mười bài. Practice mở tranh mẫu và hướng dẫn riêng cho bài. Có thể ẩn hướng dẫn rồi mở lại, hoặc trở về Learn. Bài thực hành xác nhận thao tác, người vẽ kiểm tra chất lượng nét và chuyển động.

## Settings

- General lưu giao diện, ngôn ngữ, thư mục mặc định trên desktop và thời gian autosave theo giây. Đặt 0 để tắt. Các nhãn chính có tiếng Việt và tiếng Anh. Bài học viết bằng tiếng Việt, một số tên công cụ và thông báo dùng tiếng Anh.
- Performance điều chỉnh độ phân giải canvas khi dựng chuyển động, tốc độ phát tối đa, tái sử dụng texture, WebGL 2 cho Layer Preview và ngân sách dữ liệu trong lịch sử undo. Đây là ngân sách ước lượng, giữ ít nhất một lần undo. Khi Masking, canvas dùng đủ độ phân giải hiển thị. Không giảm độ phân giải nguồn hoặc file xuất. Tắt WebGL 2 để dùng Canvas 2D cho Preview. Trình điều khiển quyết định có dùng GPU vật lý hay không.
- Editing đặt phím tắt, snap khi bắt nét và kéo key, dụng cụ mask và nội suy mặc định. Export đặt chiều cao, FPS cho dự án mới, codec H.264 hoặc H.265, CRF thấp cho chất lượng cao hơn và thư mục mặc định trên desktop. FFmpeg cần libx264 hoặc libx265 tương ứng.

## Composition, thời gian và hiệu ứng

- **Composition → New composition** tạo một lớp chứa composition con. Pre-compose selection gom các lớp đã chọn cùng con của chúng. Chọn các lớp cùng cha và cùng cảnh, kèm nguồn matte. Nhấp đúp lớp hoặc chọn Open composition. **‹ Parent comp** trở về. Composition settings sửa kích thước, FPS và thời lượng riêng. Save lưu toàn bộ cây. Render xuất composition đang mở. Dùng Import pages hoặc Append scene để dựng chapter nối tiếp.
- **Timing & compositing** trong Inspector có điểm vào/ra theo ms, Stretch theo phần trăm và Split at playhead. Blend có Normal, Multiply, Screen, Overlay, Darken và Lighten. Chọn lớp nguồn ở Matte, đảo bằng Inverted. Ẩn lớp nguồn nếu chỉ muốn dùng alpha. Pan depth thêm hệ số dịch chuyển theo pan của camera. Motion blur lấy mẫu tư thế ở bốn thời điểm.
- **Key mask** ghi mask đã áp tại playhead. Edit mask, chỉnh và Apply mask ở mốc kế tiếp để ghi key tiếp theo. Mask giữ nguyên giữa hai key. **Keys & range** trên timeline có thao tác key, Easy Ease, marker và hai biên của vùng phát lặp. Work area chỉ giới hạn preview. Alt khi kéo bỏ qua snap. Graph kéo giá trị, Velocity chỉnh đường cong.
- **Rigging → Puppet Pin** đặt một điểm biến dạng cục bộ cho mỗi lớp ảnh. Nhấp đặt, tua và kéo để tạo key pinX, pinY. Giới hạn dịch chuyển 32% bán kính. Tạo key xoay cho cha trước khi dùng Secondary motion trên con. Compositing → Volume % điều chỉnh âm lượng của soundtrack. Chỉ soundtrack của composition xuất được đưa vào MP4.
- **Codex** có thể dùng `./manga portable project.json NEW_FOLDER`, `./manga inspect NEW_FOLDER 0`, `./manga live composition INDEX`, `./manga live composition parent` và các lệnh live hiện có. Mở project trong Workspace trước khi thao tác. Live chỉnh composition đang xem, live save lưu toàn bộ dự án. Lệnh ghi qua CLI trực tiếp đồng bộ xuống đĩa. Nên dùng live khi đang chỉnh trên giao diện.

## Masking và Codex

- Nhấp phải tên, thumbnail hoặc nút ⋯ ở Layers. Ctrl + nhấp để chọn nhiều lớp. Ctrl+G tạo nhóm bằng một nút cha, Ctrl+Shift+G bỏ nhóm và giữ tư thế tại playhead. Kéo hàng đến vạch xanh để đổi thứ tự. Ctrl+X/C/V/D cắt, chép, dán, nhân đôi. F2 đổi tên. Clipboard nội bộ tồn tại trong cửa sổ hiện tại. Khi về Home, ứng dụng giải phóng clipboard nội bộ. Paste Animation thay toàn bộ track của lớp đích.
- Chọn Masking → Bézier để dùng Pen. Kéo khi thêm điểm để đặt tiếp tuyến, kéo lại điểm hoặc tay nắm để sửa. Shift + nhấp chèn điểm gần cạnh, Alt + nhấp bỏ điểm. Finish path ghi vùng chọn. Dùng Edit anchors để sửa tiếp. Trong Edge, overlay & cleanup, bật Snap rồi chỉnh Sensitivity và Snap radius theo pixel nguồn. Magnetic ưu tiên nét đen.
- Preview → Image xem phần giữ, Removed xem phần bỏ, Mask xem alpha, Animation xem tư thế. Cuộn trên Preview để phóng, kéo để di chuyển, nhấp đúp để căn lại. Paste Mask và Invert Mask tạo vùng chọn để kiểm tra trước khi Apply mask. Reset Mask bỏ mask hiện tại và lấy lại ảnh trước lần áp mask. Restore original lấy lại ảnh ban đầu.
- Ctrl+P mở Command Palette. Kéo ngang key trên Timeline để đổi thời điểm các kênh cùng mốc. Ctrl + nhấp chọn nhiều mốc rồi kéo. Nếu đụng key khác trên cùng kênh, ứng dụng khôi phục trạng thái trước khi kéo. Trong Graph kéo dọc để đổi giá trị.

### Đề xuất mask ngoại tuyến

Có thể dùng trực tiếp trên tệp bằng `./manga COMMAND PROJECT.json ARGS`, hoặc kết nối cửa sổ đang mở theo phần điều khiển bên dưới. Chỉ số lớp bắt đầu từ 0. X tăng sang phải, Y tăng xuống dưới theo ảnh nguồn. Các lệnh ảnh yêu cầu đường dẫn mới. Ví dụ với một lớp ảnh đủ lớn, thay tọa độ bằng vị trí đã kiểm tra trên ảnh.

```bash
./manga live list
./manga live source 0 work/original.png
./manga live layer 0 work/before.png
./manga live inspect 0 spans
./manga live trace 0 150 90 24
./manga live mask 0 work/selection.png
./manga live canvas work/overlay.png
./manga live propose 0 '[[110,90,0,-24],[150,40,22,0],[200,90,0,26],[150,140,-22,0]]' 6 55
./manga live suggest 0
```

`inspect` trả JSON có kích thước, hộp bao alpha, số pixel rỗng, mờ một phần, đặc, điểm neo và pivot. Thêm `spans` để đọc các đoạn có alpha khác 0 theo dạng [y, x đầu, x cuối không tính]. Phần bù là vùng trong suốt. `mask` ưu tiên vùng chọn đang sửa rồi đến mask đã áp. `source` lấy ảnh gốc mà project còn lưu. `layer` xuất PNG lớp chưa biến đổi. `preview` xuất khung ghép sạch.

`trace INDEX X Y [TOLERANCE]` lấy đường bao ngoài của vùng liên thông bốn hướng có màu gần điểm mồi. Ngưỡng 0–255. Lỗ bên trong không được giữ tự động. Với nét đứt hoặc bóng đan dày hãy dùng `propose INDEX POINTS [RADIUS [SENSITIVITY]]`. Mỗi điểm là [x,y] hoặc [x,y,dx,dy] với hai tay nắm đối xứng. Bỏ bán kính để giữ đúng tọa độ. Nếu bật bắt cạnh, bán kính từ 1 đến 40, độ nhạy 0–100. Gửi lại cả dãy điểm để thay đề xuất. Lệnh từ chối ghi đè vùng chọn thủ công.

Trong Masking, xem overlay rồi chọn Edit proposal và Split mask, Accept để tách ngay hoặc Reject để bỏ. Có thể dùng `./manga live accept 0 Hair` cho đề xuất chưa sửa. Kiểm tra lại `list`, `layer`, `inspect` và `preview` sau khi tách vì thứ tự lớp thay đổi. Khi dùng CLI trên tệp, thay đổi ghi trực tiếp vào JSON. Mở lại tệp để xem đề xuất. Lệnh `suggest` chuyển sang Rigging và dùng tên lớp cùng bề rộng vùng có pixel để ước lượng khớp. Dùng sau khi tách và đặt tên lớp. Kiểm tra vòng vàng rồi Apply pivot hoặc Dismiss. Các thuật toán này không phân loại bộ phận cơ thể.

## Tính năng mới trong 0.5

### Mask và khung xem

- Trong Masking, kéo Magnetic gần nét mực để bám đường tối. Mở Edge, overlay & cleanup để bật Snap cho Lasso, Polygon hoặc Bézier. Snap radius tính theo pixel ảnh. Đổi màu và độ mờ lớp phủ tại đây.
- Với Bézier, kéo khi đặt điểm để tạo hai tay nắm đối xứng. Kéo lại tâm hoặc đầu tay nắm để sửa. Finish path hoặc Split mask lưu đường cong cuối cùng. Edit anchors mở lại các điểm đó, kể cả sau khi mở JSON. Brush, Clean, Feather và các phép thay đổi raster sẽ gộp đường đang sửa vào mask pixel. Undo nếu muốn quay lại trước bước gộp.
- Copy mask sao chép vùng chọn hoặc mask đã áp dụng. Chọn lớp đích rồi Paste. Vùng chọn được co giãn theo kích thước ảnh đích. Clean xóa cụm pixel rời và lấp lỗ kín không vượt quá Clean area. White rim đánh dấu màu hồng những pixel sáng ở sát vùng trong suốt. Nét manga trắng có chủ ý cũng có thể được đánh dấu.
- Kéo thanh chia dọc để đổi chiều rộng Layer Preview. Bấm Layer Preview để đóng hoặc mở lại. Rê chuột trên thumbnail để xem nhanh ảnh lớn hơn.

### Rig và kiểm tra hình

- Trong Rigging, chỉnh Pivot X/Y theo pixel. Kéo Test rotation để xem thử, thả để trở lại tư thế cũ. Limit rotation đặt góc nhỏ nhất và lớn nhất. Safe Transform khóa tỷ lệ hiện tại, tạm tắt Mesh và dùng giới hạn ±45° nếu khớp chưa có giới hạn. Tắt chế độ này để trở về cài đặt trước.
- Mở Parent → Child để duyệt cây. Save rig lưu cấu trúc của cảnh hiện tại hoặc nhóm đã chọn. Với nhân vật đích, chọn các lớp tương ứng rồi Load rig. Thư viện ưu tiên tên trùng, sau đó dùng thứ tự lớp cùng loại. Pivot được chuyển theo tỷ lệ khung bao, có thể chỉnh tiếp. Kiểm tra tên, thứ tự và góc trước khi tạo key.
- Check gap so sánh alpha hai lớp ảnh cha và con trong vùng 48 × 48 pixel quanh pivot ở thời điểm hiện tại. Khớp chỉ có xương, mesh biến dạng hoặc liên kết gián tiếp cần xem bằng mắt. Inspect → Original chồng ảnh tham chiếu, Difference hiển thị sai khác và Exposed tô đỏ vùng mất độ phủ. Ảnh tham chiếu lấy từ nguồn của lớp dưới cùng trong cảnh. Các chế độ này hỗ trợ rà soát, không thể suy ra chi tiết bị che trong ảnh gốc.
- Trên Timeline, dùng hai nút bước khung hoặc phím dấu phẩy và dấu chấm. Onion chồng hai tư thế lân cận. Export → Draft MP4 · 360p tạo bản xem thử 640 × 360. CLI tương ứng là `./manga draft scene.json draft.mp4` hoặc `./manga live draft draft.mp4`.

### Motion presets

Hair, Cloth, Head và Hand dùng góc xoay. Sweat và Tear di chuyển và làm mờ lớp giọt nước có sẵn. Pan và Zoom đặt key trên camera tổng. Parallax cần ít nhất hai lớp ảnh độc lập. Anticipation tạo chuyển động lấy đà, Follow-through thêm đoạn vượt đích rồi trở lại. Tất cả đều tạo key có thể sửa. Chọn lớp con rồi bấm Secondary motion để theo các key xoay của cha với Delay và Strength. Khi áp dụng preset cho nhiều lớp, Delay tạo độ trễ theo thứ tự lớp.

Bấm Velocity để xem vận tốc của kênh đang chọn theo giây. Bấm vào nửa đầu hoặc cuối đoạn để chỉnh độ dốc ra hoặc vào. Khi con trỏ ở key đầu đoạn, có thể nhập Exit speed và Arrival speed trong Inspector. Graph chỉnh trực tiếp giá trị key.

### Trang, cảnh và lưu cục bộ

1. Project → Import pages nhận một hoặc nhiều ảnh theo thứ tự danh sách tệp. Mỗi trang là một cảnh. Trang sau được đặt vừa khung trang đầu, giữ tỷ lệ. Trong Masking, khoanh một panel rồi bấm Panel để tạo thêm cảnh theo khung chữ nhật bao vùng chọn. Trang ban đầu vẫn còn trong dự án.
2. Kéo tên cảnh bên trái để đổi thứ tự. Notes lưu ghi chú riêng. Key của lớp và camera cảnh đi cùng cảnh. Nhạc và camera tổng giữ thời gian toàn phim.
3. Ứng dụng tự lưu bản khôi phục theo Settings, mặc định 15 giây khi có thay đổi. Chọn Recovery hoặc Project → Local revisions để mở lại. Giữ 20 phiên bản gần nhất dùng chung cho các dự án trong hồ sơ ứng dụng. Electron lưu tệp nén trong thư mục studio thuộc userData. Bản web dùng IndexedDB của trình duyệt. Dùng Save as để giữ JSON lâu dài.
4. Project → Store layer, Store rig, Store motion hoặc Store audio thêm mục vào thư viện cục bộ. Project → Library để dùng lại hoặc xóa. Motion chép các track vào lớp đang chọn, bắt đầu tại con trỏ thời gian. Lưu ý các key trùng thời điểm có thể thay đổi.
5. Ctrl + bấm tên lớp để chọn nhóm rồi kéo trên canvas hoặc nhập giá trị biến đổi chung. Ctrl + bấm các hình thoi trên Timeline để chọn các key cùng hàng và cùng thời điểm, kể cả ở nhiều hàng. Shift dịch thời gian theo mili giây, Delete keys xóa nhóm. Esc bỏ chọn.
6. Ctrl+P hoặc Search mở bảng tìm lệnh. Project → Shortcuts đổi phím, bấm vào trường rồi nhấn tổ hợp mới. Bảng lệnh gồm menu, công cụ mask và các nút đang có trong chế độ hiện tại.

## Tách và xem lớp

1. Chọn File → Import artwork hoặc kéo ảnh vào cửa sổ. Ảnh đầu xác định kích thước cảnh. Chọn lớp ở Layers, chuyển sang Masking và dùng Move. Cuộn quanh con trỏ để zoom, kéo nút giữa để pan, F để vừa khung.
2. Dùng Lasso để khoanh tự do. Với Polygon, bấm từng đỉnh. Với Bézier, kéo từ mỗi đỉnh để định hướng tiếp tuyến. Nhấn Enter hoặc Finish path để giữ vùng này và khoanh tiếp. Add gộp các vùng, Subtract trừ vùng. Wand chỉ chọn các pixel liên thông trong ngưỡng Tolerance. Tô bổ sung bằng Brush hoặc xóa bằng Eraser.
3. Chỉnh Edge theo pixel ảnh, sau đó chọn Expand, Contract hoặc Feather. Invert đảo vùng chọn. Nhấn Split mask để tạo lớp mới và khoét phần tương ứng khỏi lớp gốc. Apply mask áp dụng ngay trên lớp hiện tại. Edit mask mở lại vùng đã lưu. Cặp lớp vừa tách cập nhật phần bù cùng nhau đến khi một bên được tách tiếp, vẽ bù hoặc có vùng chọn riêng. Restore original lấy lại ảnh nguồn của lớp đang chọn.
4. Với Clone, giữ Alt và bấm lấy mẫu rồi kéo trên chỗ cần bù. Paint dùng màu tự chọn. Ctrl+Z và Ctrl+Y hoàn tác và làm lại. Hãy kết thúc đường đang khoanh trước khi đổi lớp hoặc lưu. File → Save as lưu ảnh, mask, vùng chọn đã hoàn thành và rig trong JSON. Bản khôi phục được lưu riêng, tệp JSON chỉ cập nhật khi bạn lưu.
5. Layer Preview cập nhật trong khi vẽ. Cuộn và kéo ngay tại cửa sổ này để zoom và pan riêng, nhấp đúp để vừa khung. Chọn Image, Mask hoặc Animation và nền Transparent, White, Black hoặc Green. Bật 3 views để xem ảnh nguồn có vùng chọn, lớp riêng và bản ghép. Chọn Solo hoặc Ghost để kiểm tra tương quan với các lớp khác.
6. Kéo tên lớp để đổi thứ tự, nhấp đúp để đổi tên hoặc sửa Name trong Inspector. Biểu tượng mắt bật tắt hiển thị, ổ khóa bật tắt khóa lớp. Chọn một hàng ở Timeline để chuyển lớp.

## Rig và chuyển động

Chọn Rigging và đặt Pivot bằng cách bấm trên ảnh. Đặt tâm đầu ở cổ, cánh tay ở vai, cẳng tay ở khuỷu và bàn tay ở cổ tay. Dùng Parent nối bàn tay vào cẳng tay, cẳng tay vào cánh tay. Add bone tạo xương. Auto rig dùng tên lớp như face, front hair và topwear để gắn xương. Suggest pivot dùng tên và khung bao lớp. Vòng vàng biểu thị đề xuất. Sửa Proposed X/Y trước khi bấm Apply pivot, hoặc chọn Dismiss.

FK xoay lớp và các con khi kéo chuột. IK kéo pivot của lớp con đến đích bằng tối đa hai khớp cha. Thao tác này ghi key tại thời điểm hiện tại. Reset pose đặt các kênh biến đổi đã dùng về giá trị nghỉ tại thời điểm đó. Lock shape chặn thay đổi tỷ lệ, mesh, bend và pixel. Cảnh báo khớp dựa vào dịch chuyển so với cha và khung bao, có thể báo nhầm với lớp cách nhau có chủ đích. Ứng dụng từ chối chu trình cha con.

- Animation → chọn lớp, chọn Channel và nhấn K ở thời điểm đầu. Tua đến thời điểm tiếp theo và kéo lớp hoặc đổi giá trị Inspector để tạo key. Đặt key đầu cho cả x và y nếu di chuyển hai chiều. Giá trị ngoài phạm vi key giữ theo key gần nhất. Chọn key đầu đoạn để chỉnh easing. Graph cho phép kéo dọc điểm key. Hair xoay nhẹ, Breath dịch lên xuống, Blink giảm opacity (dùng trên lớp mắt mở có lớp mắt nhắm bên dưới), Beat lặp theo BPM nhập tay. Preset ghi key từ vị trí hiện tại đến giới hạn cảnh.
- Compositing chọn camera. Dùng x, y, scale, rotation và opacity để di chuyển hoặc làm mờ toàn cảnh. Chọn chiều cao 720, 1080, 1440 hoặc 2160 và FPS 24, 25, 30, 48, 50 hoặc 60. Dự án tạo từ Home giữ tỷ lệ trang khi xuất, dự án v1 cũ mặc định 16:9. Canvas dùng tọa độ ảnh, không hiện viền video. File → Save as lưu JSON nhúng PNG. Không tự lưu khi đóng cửa sổ.
- Cuộn để zoom, kéo bằng nút giữa để pan. F vừa khung, Space phát/dừng, Delete xóa key của kênh đang chọn, Ctrl+Z/Y hoàn tác/làm lại, Ctrl+S lưu, Ctrl+I nhập. Chuột phải mở menu. Kéo thanh phân cách hoặc dùng View để ẩn panel.

## Dựng cảnh, âm thanh và lưới

- File → Append scene nối một JSON đơn cảnh cùng kích thước. Ứng dụng giữ nhạc của dự án chính, dịch key theo thời gian và tạo camera riêng cho từng cảnh. Bấm Scene 2 bên trái, chỉnh Fade (ms) để mờ qua đen. Giá trị 0 tạo cắt thẳng. Thời lượng fade chia đều hai bên điểm cắt. Camera tổng tác động lên cả phim.
- File → Import audio hoặc Compositing → Import audio. Chọn lại lớp cần chuyển động ở panel trái rồi bấm Sync Y. Công cụ tạo key theo các điểm tăng âm lượng rõ rệt, có thể bắt cả giọng nói và tiếng động. Beat dùng BPM nhập tay. Trên desktop, FFmpeg chuyển âm thanh thành MP3 nhúng trong JSON, tối đa 10 phút. Khi render, tệp âm thanh chỉ định qua CLI được ưu tiên.
- Inspector → Deform mặc định Rigid. Chọn Mesh rồi đặt hai key cho bend, ví dụ 0 và 12 tại 0 và 500 ms. Lưới gồm tối đa 12 dải ngang, ghim mép trên và uốn mép dưới theo pixel. Tắt Mesh để trở về rigid. Dùng cho tóc hoặc vải, chưa có trình sửa từng đỉnh tự do.

## Điều khiển cửa sổ đang chạy

Mở AnimationApp từ menu ứng dụng hoặc chạy `npm start` trong bản nguồn. Nếu còn mở bản cũ, lưu dự án rồi khởi động lại một lần. Nút Codex và sáu ký tự bên cạnh biểu thị phiên điều khiển đã bật. Bấm nút để ngắt hoặc kết nối lại. Với browser.html trong Chromium, tải lại sau khi lưu, bấm Connect Codex, chọn đúng thư mục ~/animationapp/work/live và cấp quyền đọc ghi cho thư mục này. Tạo thư mục bằng `mkdir -p work/live` nếu giải nén bản nguồn. Giữ tab trình duyệt hoạt động để tránh bị tạm dừng.

Để kết nối từ CLI mã nguồn tới bản đã cài, dùng `./manga live --installed status` và thêm `--installed` ngay sau `live` cho các lệnh tiếp theo. Bản đã cài lưu phiên trong thư mục dữ liệu ứng dụng `motion-manga/live`.

Với bản chạy từ mã nguồn, yêu cầu dùng `./manga live status` trước khi sửa. Lệnh live dùng dự án trong bộ nhớ, kể cả phần chưa lưu. Khi có nhiều cửa sổ, dùng `./manga live --session ABCDEF status` với mã thực trên thanh menu. Ví dụ sau cần một lớp ảnh ở chỉ số 0.

```bash
cd ~/animationapp
./manga live sessions
./manga live status
./manga live list
./manga live mode Animation
./manga live select 0
./manga live key 0 0 rotation 0
./manga live key 0 600 rotation 5
./manga live seek 300
./manga live canvas work/canvas.png
./manga live play
./manga live pause
./manga live undo
./manga live save work/new.json
./manga live help
```

canvas chụp riêng canvas gồm phần phủ của trình biên tập. preview xuất một khung sạch qua JavaScript và FFmpeg. render dùng FFmpeg. save và canvas yêu cầu tên tệp mới. Các sửa đổi cập nhật trên màn hình và có thể hoàn tác. Không tự lưu xuống tệp gốc. Nếu có người sửa cùng lúc, lệnh cập nhật cũ bị từ chối. Khi hết thời gian đợi, đọc lại status và list trước khi thử lại.

Kênh cục bộ dùng tệp lệnh và phản hồi trong thư mục phiên, không mở cổng mạng và không chạy mã tùy ý từ yêu cầu. Tiến trình có quyền ghi vào thư mục này có thể đọc và chỉnh dự án qua các lệnh hỗ trợ. Không chia sẻ thư mục live. Ngắt kết nối khi không sử dụng.

## Codex CLI

Chạy `./manga help` cho tệp dự án hoặc `./manga live help` cho phiên đang mở. Chỉ số lớp tính từ 0 và thay đổi sau khi tách hoặc rig. Thời gian theo mili giây. Ví dụ với một lớp ảnh đang mở trong phiên live, Codex có thể xem dữ liệu, đề xuất pivot và chụp lại canvas để người dùng duyệt.

```bash
./manga live status
./manga live list
./manga live select 0
./manga live mode Rigging
./manga live suggest 0
./manga live canvas work/suggestion.png
./manga live check
```

Để chỉnh đề xuất theo ảnh, dùng `./manga live suggest 0 160 136`. Lệnh pivot thay đổi trực tiếp. Với lớp đã có vùng chọn hoặc mask, `./manga live mask 0 work/mask.png` xuất PNG. Sau khi kiểm tra hình xem trước, có thể tạo key và xuất video.

```bash
./manga live key 0 0 rotation 0
./manga live key 0 600 rotation 6
./manga live preview work/frame.png 300
./manga live render work/movie.mp4
```

Khi làm trên tệp, dùng `./manga import work/new.json art.png`, `./manga list work/new.json` và `./manga render work/new.json work/new.mp4`. Lệnh chỉnh sửa lưu trực tiếp vào tệp. Preview và render có thể ghi đè tệp đầu ra.

## Module tùy chọn

Mã nguồn [Stretchy Studio](https://github.com/MangoLion/stretchystudio) nằm trong upstream/stretchystudio. Bộ nhập kết quả [See-through](https://github.com/shitagaki-lab/see-through) đọc info.json và các mảnh PNG bằng JavaScript qua File → Import optimized layers hoặc `./manga parts work/new.json optimized/ original.png`. Nhánh suy luận See-through cũ chỉ được gọi khi chủ động dùng lệnh ai và cần môi trường riêng.

Đầu vào cho SAM 2 hoặc trình tách khác là PNG cùng kích thước với ảnh của lớp. Lệnh `./manga live selection 0 mask.png` nạp vùng chọn để chỉnh tiếp trong Masking. Trình nhập ưu tiên alpha nếu có pixel trong suốt, nếu không sẽ lấy kênh đỏ của ảnh xám. Không tích hợp chạy model SAM 2 tại máy.

## Kiểm thử

Chạy `./build-web.sh` sau khi sửa giao diện. Có thể build bằng Node khi không có esbuild. `npm test` chạy kiểm thử thuật toán, sự kiện giao diện với DOM mô phỏng, CLI live và quy trình tách ảnh đến xuất MP4. `bash tests/all.sh` còn dựng bộ cài Linux và kiểm tra FFmpeg đi kèm. Các bài kiểm thử cũ dùng Pillow được giữ riêng. Cần kiểm tra trực tiếp trên máy có màn hình để đánh giá độ mượt, màu và thao tác bút.

## Character Workspace

Xem [tách và duyệt nhiều vùng, gắn khớp và điều khiển bằng Live](character.vi.md).

## Hiệu năng và xuất video

**Settings → Performance** có **Mask workers** từ một đến hai luồng. Auto dựa trên số luồng trình duyệt báo. **RAM preview (MiB)** mặc định bằng 0 để tắt. Bật nếu bạn thường tua lại cùng cảnh. **Clear cache** giải phóng khung đã giữ. **Performance overlay** hiển thị số lượt vẽ mỗi giây, p95 thời gian gọi vẽ, lệnh vẽ và bộ nhớ cache ước tính. Phần WebGL chỉ thuộc khung xem layer.

Trên desktop, **Settings → Export → Check encoders** chạy thử FFmpeg cục bộ. CPU dùng Codec và Quality (CRF). Nếu chọn tên encoder cụ thể, tên đó quyết định codec và tham số chất lượng riêng. Khi gặp lỗi phần cứng, có thể chọn chạy lại bằng CPU. Fast ưu tiên tốc độ. Balanced giữ mặc định. High Quality dùng preset chậm hơn trên CPU. Master với CPU H.264 dùng CRF 0 và YUV 4:4:4, có thể không tương thích với một số trình phát. Chuyển đổi RGBA sang YUV có thể thay đổi màu. Master với codec khác dùng cấu hình High Quality.

**Export → Work Area MP4** xuất từ đầu vùng làm việc tới trước mốc kết thúc. Mỗi lượt xuất dùng bản chụp tại lúc yêu cầu. Bạn có thể tiếp tục sửa và xếp thêm ba video vào hàng chờ. Bấm Cancel để hủy. Ứng dụng giữ tệp đích cũ cho tới khi mã hóa thành công. Chờ hoàn tất hoặc hủy hàng đợi trước khi thoát.

## Hiệu ứng VFX

Mở **Learn → VFX Studio → Practice** hoặc chọn lớp ảnh rồi chuyển sang **VFX**. Rê chuột để xem thử. Bấm tên hiệu ứng để thêm. Chọn **Eye Glow**, đặt điểm sáng trên canvas rồi bấm ◇ cạnh intensity. Đưa playhead đến mốc tiếp theo và kéo thanh trượt. Dùng Graph hoặc Velocity để chỉnh nhịp.

Khi đặt lớp điều chỉnh trong composition con, màu nền và các lớp ở composition cha được giữ nguyên. Để chỉnh màu cả cảnh, thêm lớp điều chỉnh ở composition cha.

**Comic Split Screen** tạo đường chia khung. Chọn **Trái** hoặc **Phải** trên ảnh phía trên để lộ ảnh bên dưới. Đặt key **offset** để trượt hai nửa. Với **Screen Crack**, chọn tâm trên canvas và tăng **growth** từ 0 lên 100. Giữ **seed** cố định để nét nứt mọc liền mạch.

**Displacement Map** lấy kênh đỏ và xanh lá của ảnh làm độ lệch ngang và dọc. Giá trị 128 giữ nguyên vị trí. Đổi **shiftX**, **shiftY** và **zoom** hoặc thay ảnh bằng **Thay nguồn** để giữ key.

Thả SVG tĩnh có đường nét, hình cơ bản hoặc chuyển sắc nội bộ vào thư viện. App chuyển một lần sang PNG khi nhập, tối đa 2 MiB SVG và 16 MP. Chuyển chữ thành đường nét trước khi nhập. Bản desktop giữ độ trong suốt của overlay WebM VP8 và VP9 có cờ alpha. Dùng **Export → Render transparent WebM** để xuất cả cảnh hoặc **Work Area transparent WebM** để xuất vùng làm việc. WebM dùng VP9 trên CPU và bỏ màu nền của cảnh. Lớp ảnh nền vẫn hiển thị. Chọn MP4 khi cần âm thanh.

Thả riêng một tệp WebP động vào thư viện VFX. Editor lưu các khung PNG theo thời lượng gốc. Dùng **rate** để đổi tốc độ và **Reverse** để phát ngược. Khi giảm độ phân giải preview, video có thể dùng ảnh thu nhỏ. Bản xuất vẫn đọc nguồn đầy đủ.

Đặt lớp điều chỉnh bên dưới chữ để giữ chữ rõ. Kéo tiêu đề hiệu ứng để đổi thứ tự. Dùng **Bỏ qua** để đối chiếu với ảnh gốc. Nhập LUT màu bằng một tệp .cube hoặc kéo dãy PNG vào thư viện. Khi chuyển máy, sao chép cả thư mục project. Bản cũ có thể không mở được project đã thêm VFX. [Định dạng, giới hạn và hướng dẫn](vfx.md).
