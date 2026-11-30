# Tour 360°: tách "đi lại" khỏi "quyết định"

Kế hoạch đổi cách khách di chuyển trong tour 360° ở viewer công khai (`PanoramaViewerModal`).
Áp dụng cho mọi khách sạn có tour, chạy thử trên Wengg Bình Thạnh (hotel 907) và Phú Quốc (hotel 908).

## 1. Vì sao đổi

Mô hình cũ: mọi hotspot chuyển cảnh là cùng một vòng tròn có mũi tên, chạy theo camera trên một
elip dưới chân người xem.

- Hotspot không nằm đúng chỗ đã gắn trong editor ("Vào phòng 101" không nằm trên cửa phòng 101).
- "Đi 3 m", "Vào phòng" và "Lên tầng" trông giống hệt nhau; biểu tượng mũi tên không hợp với khách sạn.
- Cả cụm mũi tên chạy theo khi xoay camera, nhãn chồng nhau; màn hình rối.
- Tour không nối với việc bán phòng: không thấy hạng phòng, giá, không có nút đặt.

## 2. Mô hình mới

Chỉ có **2 thứ**, tự suy ra từ chỗ admin đặt hotspot — editor vẫn chỉ có 2 công cụ như cũ (Chuyển cảnh /
Thông tin), không phải chọn thêm loại nào. Không có hotspot đặc thù cho thang máy: khách sạn dùng thang bộ
hay thang máy đều dùng chung một kiểu.

| Hotspot | Viewer vẽ thành | Bấm vào |
|---|---|---|
| Chuyển cảnh trong cùng khu vực, **đặt trên sàn** (pitch ≤ −10°) | Chevron đi bộ kiểu Street View dưới chân | Đi tới cảnh đó |
| Chuyển cảnh khách sạn → phòng | Điểm bấm có nhãn "Phòng 102 · Standard" | Vào phòng. Rê chuột: ảnh, hạng, giá |
| Chuyển cảnh phòng → khách sạn | Điểm bấm có nhãn "Ra hành lang" | Về hành lang |
| Chuyển cảnh trong cùng khu vực, **đặt ở cửa/tường** (lên/xuống tầng, cầu thang, ban công...) | Điểm bấm có nhãn admin đặt (vd. "Lên tầng 2") | Đi tới cảnh đó. Rê chuột: ảnh nơi đến |
| Thông tin | Điểm bấm "i" có nhãn | Mở thẻ thông tin |

Mọi điểm bấm dùng **cùng một kiểu**: vòng tròn kính mờ + nhãn (như hotspot "i"), chỉ biểu tượng nhỏ bên trong
khác — chỉ 3 biểu tượng: "i" cho thông tin, cầu thang cho lối lên/xuống tầng, cánh cửa cho mọi lối khác (vào phòng, ra hành lang, nhà hàng, ban công...). Điểm bấm nằm đúng yaw/pitch đã gắn trong editor; chevron đi bộ chỉ
dùng hướng của điểm gắn. Luật suy ra: `lib/tour/navKind.ts` (`FLOOR_PITCH = -10`). Editor hiện một dòng giải
thích khách sẽ thấy gì và cách đổi (kéo hotspot lên cửa/tường hoặc xuống sàn).

### 2.1. Đi bộ (kiểu Street View)

- Làm theo Street View: mỗi lối đi là một chevron trắng nằm trên mặt sàn quanh chân người xem (cách chân 1,6 lần
  chiều cao mắt), theo hướng (yaw) của điểm đã gắn. Đây là hình 3D thật trên sàn rồi chiếu theo camera
  (`lib/tour/floor.ts`, `projectHotspot.ts`): ngẩng lên thì chevron trôi khỏi đáy màn hình, cúi xuống thì hiện rõ;
  không dính vào màn hình. Lối ở sau lưng (lệch quá 95°) thì ẩn. Hai lối gần cùng hướng được tách tối thiểu 24°.
  Trỏ vào chevron: sáng lên + hiện tên nơi đến.
- Con trỏ trên sàn (thứ duy nhất đi theo chuột): rê xuống nửa dưới ảnh, lối `WALK` gần hướng con trỏ nhất (lệch tối
  đa 30° theo yaw) được chọn — hiện vòng tròn nằm trên sàn dưới con trỏ, bên trong có mũi tên chỉ hướng lối đó, kèm
  tên nơi đến; chevron của lối đó sáng lên. Bấm (không kéo) là đi.
- Màn hình cảm ứng: chạm chevron hoặc chạm lên sàn theo cùng luật.
- Chuyển cảnh: trượt không gian kiểu Street View, không quay đầu (xem 2.5); giữ hướng nhìn sang cảnh mới (`carryYaw`).

### 2.2. Thanh điều hướng và danh sách khu vực

- Một thanh duy nhất ở góc trên trái (`TourNavBar.tsx`): **← | tên cảnh ▾ | ✕**. ← (Quay lại) chỉ hiện khi đã đi
  qua cảnh khác; ✕ đóng tour. Thanh dùng token màu của web (nền panel, viền, chữ, xanh accent) nên theo giao
  diện sáng/tối của trang. Điện thoại: thanh chiếm hết bề ngang.
- Bấm tên cảnh = mở bảng Khu vực (`TourAreasPanel.tsx`) ngay dưới thanh: tiêu đề là tên khách sạn + tổng số góc
  nhìn; Khu chung (cảnh cấp khách sạn) luôn mở, mỗi phòng là 1 nhóm gập (phòng đang đứng mở sẵn).
  Tour chỉ có 1 cảnh thì tên cảnh chỉ để đọc.
- Mỗi cảnh có thumbnail nhỏ (qua `next/image`, không dùng ảnh gốc 4096 px) và tên; cảnh đang xem tô xanh.
- Bấm một cảnh là tới thẳng cảnh đó. Esc hoặc bấm ra ngoài thì đóng. Điện thoại: bảng trượt lên từ đáy, nền mờ.

### 2.3. Thanh phòng

Khi đang ở trong một phòng, phía trên màn hình (đáy để trống cho chevron trên sàn) có thanh: tên phòng · hạng phòng · giá/đêm và nút **Xem & đặt phòng**
dẫn tới trang chi tiết phòng. Ra hành lang thì bấm điểm «Ra hành lang» ở cửa phòng (không có nút trên thanh).

### 2.4. Gợi ý lần đầu

Mở tour lần đầu: dòng gợi ý ngắn "Bấm mũi tên hoặc bấm lên sàn để đi · Bấm điểm tròn để xem, vào phòng hay lên tầng", tự ẩn sau vài giây
hoặc khi khách thao tác.

### 2.5. Hiệu ứng chuyển cảnh

Hai kiểu riêng theo ý nghĩa, chung một cơ chế: cảnh cũ **không bị gỡ ngay** mà nằm đè lên cảnh mới (giữ nguyên
khung 3D đã tải), chờ ảnh mới **vẽ xong** rồi mới chạy hiệu ứng rời đi — không còn chớp màn đen giữa 2 cảnh.
Ảnh các nơi đến của cảnh đang xem được tải trước nên bấm đi gần như không phải chờ.

| | Đi bộ (chevron, bấm lên sàn) | Vào/ra (cửa phòng, ra hành lang, lên/xuống tầng, nhà hàng...) |
|---|---|---|
| Cảnh cũ | **Trượt không gian** (xem dưới) — không quay đầu, giữ nguyên hướng đang nhìn | Tiến nhanh về phía cửa (FOV × 0,6, 320 ms) |
| Chuyển | Bước trượt xong thì cảnh mới (mở đúng khung hình cuối của bước trượt) thay chỗ, tan 160 ms — không thấy chỗ nối | Tối + nhoè dần như bước qua ngưỡng rồi tan (560 ms) |
| Cảnh mới | Đã đứng đúng chỗ, hotspot hiện ngay | Sáng dần từ tối ấm, hơi thu nhỏ rồi trở về (700–750 ms) |

**Trượt không gian (kiểu Street View, `lib/tour/walkProxy.ts`).** Hai ảnh 360 được dán lên CÙNG một khối phòng
xấp xỉ (sàn, trần, 2 tường bên, 2 đầu — dựng theo trục hướng đi), camera đi thẳng từ chỗ chụp A sang chỗ chụp B:
sàn trôi dưới chân, tường/cửa lướt qua, ảnh A hoà dần sang ảnh B (30–75% quãng) trên cùng khối đó nên không gian
này trượt liền sang không gian kia. Đơn vị = chiều cao mắt (sàn ở y = −1).

- Khoảng cách A → B suy từ góc cúi của chevron: `1 / tan(−pitch)` (chặn 5°–45°). Thời gian 650–1200 ms theo quãng.
- Ảnh B quay theo heading: yaw B = yaw A + (heading A − heading B), cùng công thức `carryYaw`.
- Khối phòng được **dò tự động** lúc rảnh (sau khi cảnh hiện ~1 s): so khớp 2 ảnh thu nhỏ 512×256
  (`panoPixels.ts`) nhìn từ điểm giữa bước, dò lần lượt từng cạnh (`fitWalkBox`). Chưa dò xong thì dùng khối mặc định.
- Vật nhô ra (đèn tường, vách lam) hoặc phòng không giống hộp sẽ hơi nhoè/bóng đôi giữa bước — Street View cũng vậy.
- Vẽ bằng 1 tấm phủ màn hình + shader bắn tia (`usePanoramaScene`, `walk()` của `PanoramaCanvas`); trong lúc trượt
  ẩn chevron/điểm bấm. Ảnh nơi đến không tải được trong 1,5 s thì bỏ bước trượt, chỉ hoà ảnh.

Quay lại và nhảy qua bảng Khu vực: chỉ hoà ảnh (320 ms).

**Giảm chuyển động** (cài đặt hệ điều hành, vd. Windows tắt "Animation effects" thì Chrome báo
`prefers-reduced-motion: reduce`): đi bộ vẫn trượt (chính là thao tác đi khách bấm, ngắn, không nhoè/loé); vào/ra
không bay camera, chỉ tối rồi sáng lại.

Code: `PanoramaViewerModal.tsx` (`WALK`, `MOTION`, `beginLeave`, `handleSceneReady`, dò khối phòng), CSS
`PanoramaViewerModal.module.css`; `lib/tour/walkProxy.ts` (+ test); `panoPixels.ts`; `usePanoramaScene` (shader bước
đi; chỉ báo "sẵn sàng" khi khung hình đầu có ảnh).

## 3. Dữ liệu

Không thêm trường nào: loại hotspot suy ra lúc hiển thị từ phạm vi cảnh nguồn/đích và pitch. Một lần sửa dữ
liệu Wengg (hotel 907, 908): 10 hotspot lên/xuống tầng đang gắn ở chân cửa thang được nâng lên ngang cửa
(pitch −3°, giữ yaw) để thành điểm bấm có nhãn thay vì chevron; script upload tour đặt lối sang tầng khác ở
pitch −3° để chạy lại không lệch. Sao lưu trước khi sửa: `db_backup_truoc_lift_door.sql` (scratchpad).

## 4. Thay đổi code (chỉ wen-go)

- `lib/tour/navKind.ts` (+ test): luật suy ra loại; `lib/tour/floor.ts` (+ test): hình trên sàn + phép chiếu.
- `lib/tour/toPanoramaTour.ts`: gắn loại suy ra, `roomId` của cảnh.
- `components/panorama/`:
  - `projectHotspot.ts`: chevron đi bộ dựng 3D trên sàn rồi chiếu; lối sau lưng ẩn.
  - `HotspotOverlay.tsx`: chevron + một kiểu điểm bấm chung; editor giữ marker cũ.
  - `PanoramaCanvas.tsx`: con trỏ trên sàn, bấm lên sàn để đi, `flyTo`.
  - `TourAreasPanel.tsx`, `TourRoomBar.tsx`, `TourHint.tsx`, `PanoramaViewerModal.tsx`.
- Editor (hướng dẫn: [TOUR_360_EDITOR.md](TOUR_360_EDITOR.md)): marker cùng kiểu viewer (`TourIcons.tsx`), đường sàn −10°, chế độ Xem như khách (phím V), dòng giải thích khách sẽ thấy gì.
- `app/hotel/[id]/...`: truyền `rooms` cho viewer. i18n `vi.json`, `en.json`.

## 5. Kiểm tra

- `tsc`, `eslint`, `vitest` (navKind, toPanoramaTour).
- Chrome thật, hotel 907 và 908:
  - Sảnh lễ tân → bảng thang máy → chọn tầng 1 → tới sảnh thang tầng 1.
  - Bấm lên sàn dọc hành lang → tới đúng đoạn kế tiếp.
  - Biển cửa nằm đúng toạ độ đã gắn (so vị trí trên màn hình với phép chiếu yaw/pitch).
  - Bấm biển "101" → vào phòng; thanh phòng hiện tên, hạng, giá; "Ra hành lang" quay ra đúng chỗ.
  - Bảng "Khu vực" mở được, bấm cảnh tới đúng cảnh.
  - Không có màn đen "Không thể tải ảnh", không có lỗi trang.
- Khổ điện thoại 390 px và tablet 768 px: không tràn ngang, bảng khu vực thành bảng trượt từ đáy.
- Editor: mở, sửa loại Đi bộ / Thang máy, lưu được; marker editor vẫn kéo được.

## 6. Ngoài phạm vi lần này

- Sơ đồ tầng (cần toạ độ điểm chụp).
- Công cụ đặt `heading` cho ảnh chủ khách sạn tự upload.
- Đổi hotspot `MediaGallery` sang ảnh nhỏ.
