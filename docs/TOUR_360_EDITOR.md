# Hướng dẫn editor tour 360°

Dành cho người dựng tour (admin hoặc chủ khách sạn): gắn lối đi, cửa và thông tin lên ảnh 360, đặt tên ảnh,
chọn ảnh bắt đầu. Cách khách xem tour được mô tả ở [TOUR_360_NAVIGATION.md](TOUR_360_NAVIGATION.md).

Trong editor, "ảnh" = một ảnh 360 (panorama), "điểm" = một chỗ gắn trên ảnh (hotspot).

## 1. Editor làm gì, không làm gì

- **Làm:** gắn điểm lên từng ảnh, đặt tên ảnh (Việt/Anh), chọn ảnh bắt đầu.
- **Không làm:** upload hay xoá ảnh. Ảnh 360 được upload ở trang quản lý khách sạn (khu chung: sảnh, hành lang,
  nhà hàng...) và trang quản lý từng phòng (ảnh trong phòng). Upload ở đâu thì ảnh thuộc phạm vi đó.
- Mở editor: trang quản lý khách sạn → **Tour 360°**, hoặc vào thẳng `/admin/tour/{id khách sạn}`.

## 2. Màn hình

| Vùng | Có gì |
|---|---|
| Thanh trên, trái | Đóng, tên khách sạn và ảnh đang mở |
| Thanh trên, **giữa** | 4 nút **Xoay · Lối đi · Cửa · Thông tin**, rồi **Sơ đồ** |
| Thanh trên, phải | Hoàn tác / Làm lại, **Xem như khách**, trạng thái lưu, **Lưu** |
| Cột trái | Tab **Ảnh 360**: ảnh khu chung xếp theo tầng (đọc từ tên ảnh), rồi từng phòng. Chấm xanh = đủ, chấm cam = còn thiếu, nhãn **Bắt đầu** = ảnh mở đầu. Tab **Việc còn thiếu**: danh sách việc máy tự tìm, bấm **Làm** để làm ngay |
| Ảnh (giữa) | Chiếm gần hết màn hình. Chọn một điểm thì **thẻ sửa** nổi ở góc trên-phải. Góc dưới-trái: tên ảnh + số điểm, bấm để mở thẻ **Ảnh này** (danh sách điểm, đổi tên, đặt ảnh bắt đầu). Góc dưới-phải: phóng to / thu nhỏ / đặt lại / ẩn cột trái / phím tắt |

## 3. Ba nút gắn

| Nút (phím) | Dùng cho | Đặt ở đâu |
|---|---|---|
| **Lối đi** (L) | Đi bộ sang ảnh khác **trong cùng khu**: sảnh → sảnh chờ, đoạn hành lang này → đoạn kia, phòng ngủ → phòng tắm | Bấm lên **sàn** theo hướng khách sẽ đi tới. Bấm lên tường thì điểm tự hạ xuống sàn (giữ hướng) |
| **Cửa** (C) | Vào phòng, ra hành lang, cửa thang máy / cầu thang, nhà hàng, ban công | Bấm lên **cửa**. Bấm xuống sàn thì điểm tự nâng lên ngang cửa |
| **Thông tin** (I) | Giới thiệu một vật/khu vực (quầy lễ tân, minibar, view...) | Bấm lên vật đó |

Đặt xong, thẻ sửa mở ngay với danh sách **nơi đến** (có ảnh nhỏ) đã lọc sẵn:

- **Lối đi** chỉ cho chọn ảnh cùng khu (khu chung → khu chung; trong phòng → cùng phòng).
- **Cửa** ở khu chung: các phòng đứng đầu (ảnh bắt đầu của phòng ở trên cùng), rồi khu chung. Cửa trong phòng:
  khu chung (ra hành lang) đứng đầu, rồi các góc của chính phòng.
- **Nhãn tự điền** khi chọn nơi đến: "Phòng 102", "Ra hành lang", "Lên tầng 2" / "Xuống tầng G" (khi 2 ảnh ghi
  tầng khác nhau), hoặc tên ảnh đích. Sửa được; nhãn cửa phòng và "Ra hành lang" do viewer tự đặt nên không cần sửa.
- Thẻ có một dòng **Khách thấy...** nói khách sẽ thấy mũi tên trên sàn, cửa phòng kèm giá, hay biểu tượng cầu thang.
- **Lối quay về:** ô "Tự tạo lối quay về khi lưu" bật sẵn. Khi Lưu, ảnh đích được thêm một lối trỏ về ảnh này
  (hướng ngược lại, lối đi bộ thì nằm trên sàn). Mở ảnh đích để chỉnh vị trí nếu cần. Nếu ảnh đích đã có lối về,
  thẻ ghi "Đã có lối quay về".

Dữ liệu vẫn chỉ có 2 loại hotspot (chuyển cảnh / thông tin); Lối đi và Cửa khác nhau ở **chỗ đặt**. Viewer suy ra
cách vẽ từ đó (xem mục 2.5 của TOUR_360_NAVIGATION.md):

| Điểm | Khách thấy |
|---|---|
| Lối đi | **Mũi tên đi bộ** kiểu Street View dưới chân, chỉ theo hướng điểm đặt |
| Cửa từ khu chung vào phòng | Điểm bấm **cánh cửa**, nhãn "Phòng 102 · Standard"; rê chuột thấy ảnh, hạng, giá |
| Cửa từ phòng ra khu chung | Điểm bấm **cánh cửa**, nhãn "Ra hành lang" |
| Cửa sang tầng khác | Điểm bấm **cầu thang** (thang máy hay thang bộ đều vậy), nhãn bạn đặt |
| Cửa cùng tầng (nhà hàng, ban công...) | Điểm bấm **cánh cửa**, nhãn bạn đặt |
| Thông tin | Điểm bấm chữ **"i"**, nhãn bạn đặt; bấm mở thẻ mô tả |

Khi đang đặt hoặc chọn Lối đi / Cửa, ảnh hiện **đường nét đứt** ở độ cao −10° (thấp hơn tầm mắt 10°): dưới đường là
sàn (lối đi), trên đường là cửa/tường. Kéo một điểm thì nó vẫn ở đúng phía của nút đã tạo ra nó.

## 4. Sơ đồ khách sạn

Nút **Sơ đồ** (phím S) mở sơ đồ toàn tour, tính trên các điểm đã lưu:

- Mỗi tầng 1 dải: ảnh khu chung ở trên, các phòng ở dưới (phòng nằm ở tầng của hành lang có cửa vào nó; phòng
  chưa có cửa vào thì đoán tầng theo số phòng, 203 → tầng 2).
- Đường liền = đi được 2 chiều; **nét đứt cam** = một chiều (thiếu lối quay về); **ô phòng viền cam** = phòng
  chưa có cửa vào. Ô đang mở tô xanh.
- Bấm ô nào thì mở ảnh đó (ô phòng mở ảnh bắt đầu của phòng). Esc hoặc bấm ra ngoài để đóng.

## 5. Dựng tour cho một khách sạn

1. Upload ảnh 360 ở trang quản lý khách sạn (khu chung) và từng phòng. Mở editor.
2. Bấm tên ảnh ở góc dưới-trái để đặt tên rõ, có tầng cho khu chung (xem mục 8). Chọn **ảnh bắt đầu** cho khu chung
   (thường là sảnh lễ tân) và cho mỗi phòng (thường là phòng chính).
3. Khu chung: nối sảnh → sảnh chờ → nhà hàng... bằng **Lối đi**, bấm lên sàn theo hướng đi.
4. Thang máy / cầu thang: ở sảnh mỗi tầng, dùng **Cửa** bấm lên cửa thang, mỗi tầng đến được một điểm (nhãn tự
   thành "Lên tầng 2", "Xuống tầng G"). Đặt cạnh nhau, không chồng lên nhau.
5. Hành lang: nối các đoạn bằng **Lối đi**; ở mỗi cửa phòng dùng **Cửa**, chọn phòng đó trong danh sách nơi đến.
6. Trong phòng: nối các góc (phòng ngủ, phòng tắm, ban công...) bằng **Lối đi** (hoặc **Cửa** ở cửa ban công).
   Lối "Ra hành lang" thường đã được tạo tự động khi gắn cửa phòng ở bước 5 — chỉ cần chỉnh vị trí.
7. Thêm **Thông tin** cho những thứ đáng giới thiệu.
8. **Lưu** (Ctrl+S) mỗi ảnh. Mở tab **Việc còn thiếu** và làm hết; xem **Sơ đồ** để chắc không còn nét đứt / ô cam.
9. Bật **Xem như khách** để đi thử từ sảnh tới từng phòng và quay ra.

## 6. Xem như khách

Nút **Xem như khách** (phím V) cho thấy ảnh đúng như khách thấy: mũi tên đi bộ dưới chân, điểm bấm với biểu tượng
i / cầu thang / cánh cửa, con trỏ trên sàn. Bấm một lối thì editor mở ảnh đích (như khách đi sang). Ở chế độ này
không đặt hay kéo điểm được; bấm lại nút (hoặc Esc) để về sửa. Bản xem dùng cả những thay đổi **chưa lưu** của
ảnh đang mở.

## 7. Việc còn thiếu

Tab **Việc còn thiếu** ở cột trái tự tìm (trên các điểm đã lưu), xếp theo mức quan trọng:

| Việc | Bấm **Làm** thì |
|---|---|
| Phòng chưa có cửa vào | Mở hành lang có số phòng trong tên (hoặc cùng tầng), bật nút **Cửa**, điểm đặt ra nối sẵn tới ảnh bắt đầu của phòng |
| Ảnh chưa có lối đi nào (khách vào là kẹt) | Mở ảnh đó, bật **Lối đi** (hoặc **Cửa** nếu khu đó chỉ có 1 ảnh) |
| Lối một chiều (A → B mà B chưa có lối về A) | Mở B, bật đúng nút, điểm đặt ra nối sẵn về A |
| Ảnh chưa có tên tiếng Anh | Mở ảnh đầu tiên còn thiếu và thẻ đổi tên |

Không còn việc nào thì tab ghi "Tour đã đủ".

## 8. Đặt tên

- **Tên ảnh khu chung nên ghi tầng:** "Tầng G – Sảnh lễ tân", "Hành lang tầng 1 – phòng 101 & 102",
  "Sảnh thang máy tầng 2". Editor dùng tầng để xếp cột trái và sơ đồ, tự đặt nhãn "Lên/Xuống tầng"; viewer dùng
  để vẽ biểu tượng cầu thang. Không ghi tầng thì đặt nhãn điểm có chữ "Lên tầng …" / "Xuống tầng …".
- **Tên hành lang nên có số phòng** ("… phòng 101 & 102") để "Việc còn thiếu" mở đúng hành lang khi phòng chưa có cửa.
- **Tên ảnh trong phòng:** "Phòng 101 – Phòng ngủ". Cột trái và bảng khu vực của khách tự bỏ phần "Phòng 101 –".
- Điền thêm **tiếng Anh** (tab EN); bỏ trống thì khách dùng tiếng Anh thấy tiếng Việt.

## 9. Luật liên kết

- Ảnh **khu chung** đi tới được khu chung khác hoặc **mọi** phòng.
- Ảnh **của một phòng** chỉ đi tới khu chung hoặc các ảnh **cùng phòng** (sang phòng khác phải ra hành lang).
  Danh sách nơi đến đã lọc sẵn theo luật này; máy chủ cũng kiểm lại khi lưu.
- Không trỏ về chính nó. Tối đa 50 điểm mỗi ảnh.

## 10. Phím tắt

| Phím | Việc |
|---|---|
| L / C / I | Gắn Lối đi / Cửa / Thông tin (bấm lên ảnh để đặt) |
| S | Mở/đóng Sơ đồ |
| V | Bật/tắt Xem như khách |
| Esc | Thôi đặt điểm → thôi Xem như khách → đóng thẻ điểm |
| Kéo điểm | Dời điểm |
| Delete | Xoá điểm đang chọn |
| Ctrl+D | Nhân bản điểm |
| Ctrl+S | Lưu ảnh đang mở |
| Ctrl+Z / Ctrl+Y | Hoàn tác / Làm lại |
| + / − / 0 | Phóng to / thu nhỏ / đặt lại góc nhìn |
| F | Ẩn/hiện cột ảnh |

## 11. Kiểm tra trước khi xong

- Tab **Việc còn thiếu** ghi "Tour đã đủ"; **Sơ đồ** không còn nét đứt cam hay ô phòng viền cam.
- Khu chung và từng phòng đều có **ảnh bắt đầu**.
- Đi thử bằng **Xem như khách** từ sảnh tới từng phòng và quay ra.
- Không có hai điểm bấm chồng nhãn lên nhau.
- Đã **Lưu** (thanh trên ghi "Đã lưu").

## 12. Lỗi thường gặp

| Hiện tượng | Cách sửa |
|---|---|
| Lối sang tầng khác hiện hình cánh cửa thay vì cầu thang | Tên 2 ảnh không ghi tầng — sửa tên, hoặc nhãn có "Lên tầng …" |
| Muốn lối đi bộ sang phòng khác | Không được: vào phòng luôn là **Cửa** (từ hành lang); trong phòng chỉ đi bộ giữa các góc của cùng phòng |
| Danh sách nơi đến trống | Nút đang dùng không nối được tới ảnh nào (vd. Lối đi trong phòng chỉ có 1 ảnh) — dùng **Cửa** |
| Nơi đến báo "không còn — chọn lại" | Ảnh đích đã bị xoá ở trang quản lý hoặc sai luật liên kết (mục 9) |
| Đổi ảnh bị hỏi "chưa lưu" | Lưu (Ctrl+S) hoặc chấp nhận bỏ thay đổi |
