# Hướng dẫn editor tour 360°

Dành cho người dựng tour (admin hoặc chủ khách sạn): gắn hotspot, đặt tên panorama, chọn cảnh bắt đầu.
Cách khách xem tour được mô tả ở [TOUR_360_NAVIGATION.md](TOUR_360_NAVIGATION.md).

## 1. Editor làm gì, không làm gì

- **Làm:** gắn hotspot lên từng panorama, đặt tên panorama (Việt/Anh), chọn panorama bắt đầu.
- **Không làm:** upload hay xoá panorama. Ảnh 360 được upload ở trang quản lý khách sạn (ảnh khu chung: sảnh,
  hành lang, nhà hàng...) và trang quản lý từng phòng (ảnh trong phòng). Upload ở đâu thì panorama thuộc phạm vi đó.
- Mở editor: trang quản lý khách sạn → **Tour 360°**, hoặc vào thẳng `/admin/tour/{id khách sạn}`.

## 2. Màn hình

| Vùng | Có gì |
|---|---|
| Thanh trên | Tên khách sạn và panorama đang mở, trạng thái lưu, Hoàn tác / Làm lại, **Lưu hotspot**, ẩn/hiện 2 bảng, sáng/tối |
| Cột trái **Panorama** | Cây panorama: *Hành lang / khách sạn* rồi từng phòng. Nhãn **Bắt đầu** = cảnh mở đầu. ⚠ ở một phòng = chưa có lối nào từ hành lang dẫn vào. "Phòng chưa có panorama" ở cuối |
| Khung ảnh | Thanh công cụ (**Xoay**, **Chuyển cảnh**, **Thông tin**, **Xem như khách**), hướng nhìn + toạ độ con trỏ ở góc dưới, nút phóng to / thu nhỏ / đặt lại / tập trung |
| Bảng phải | Tab **Hotspot** (danh sách + chi tiết hotspot đang chọn) và tab **Panorama** (tên, cảnh bắt đầu) |

## 3. Chỉ có 2 loại hotspot

| Công cụ | Dùng cho |
|---|---|
| **Chuyển cảnh** (phím N) | Mọi lối đi sang panorama khác: đi bộ, vào phòng, ra hành lang, lên/xuống tầng, nhà hàng, ban công... |
| **Thông tin** (phím I) | Giới thiệu một vật/khu vực (quầy lễ tân, minibar, view...), có tên và mô tả |

Không cần chọn "kiểu" cho hotspot chuyển cảnh. Khách thấy gì **tự suy ra từ chỗ bạn đặt nó**:

| Bạn đặt hotspot chuyển cảnh | Khách thấy |
|---|---|
| Trong cùng khu vực, **trên sàn** (dưới đường sàn, xem mục 4) | **Mũi tên đi bộ** kiểu Street View dưới chân, chỉ theo hướng điểm đặt. Bấm mũi tên hoặc bấm lên sàn theo hướng đó để đi |
| Từ hành lang/sảnh **vào một phòng** | Điểm bấm hình **cánh cửa**, nhãn tự động "Phòng 102 · Standard"; rê chuột thấy ảnh, hạng, giá |
| Từ phòng **ra hành lang** | Điểm bấm hình **cánh cửa**, nhãn "Ra hành lang" |
| Trong cùng khu vực, **ở cửa / tường**, sang **tầng khác** | Điểm bấm hình **cầu thang** (thang máy hay thang bộ đều vậy), nhãn bạn đặt |
| Trong cùng khu vực, **ở cửa / tường**, cùng tầng (nhà hàng, ban công...) | Điểm bấm hình **cánh cửa**, nhãn bạn đặt |
| Hotspot **Thông tin** | Điểm bấm chữ **"i"**, nhãn bạn đặt; bấm mở thẻ mô tả |

Mọi điểm bấm cùng một kiểu (vòng tròn kính mờ + nhãn) và nằm **đúng chỗ bạn đặt**. Mũi tên đi bộ chỉ dùng
**hướng** của điểm đặt, nên đặt nó trên sàn ngay hướng khách sẽ đi tới.

Mỗi hotspot chuyển cảnh trong bảng phải có một dòng nói khách sẽ thấy gì và cách đổi (kéo lên cửa/tường hoặc
xuống sàn).

## 4. Đường sàn

Khi đang đặt hoặc kéo hotspot chuyển cảnh, hoặc đang chọn một hotspot chuyển cảnh, khung ảnh hiện **một đường
nét đứt ngang ảnh** ở độ cao −10° (thấp hơn tầm mắt 10°):

- Đặt **dưới** đường = trên sàn = **mũi tên đi bộ**.
- Đặt **trên** đường = ở cửa / tường = **điểm bấm có nhãn**.

Lối vào phòng và lối ra hành lang luôn là điểm bấm cửa, đặt ở đâu cũng vậy (nên đặt trên cửa phòng).

## 5. Dựng tour cho một khách sạn

1. Upload ảnh 360 ở trang quản lý khách sạn (khu chung) và từng phòng. Mở editor.
2. Tab **Panorama** của từng cảnh: đặt tên rõ, có tầng cho khu chung (xem mục 7). Chọn **cảnh bắt đầu** cho khu
   chung (thường là sảnh lễ tân) và cho mỗi phòng (thường là phòng chính).
3. Khu chung: nối sảnh → sảnh chờ → nhà hàng... bằng **lối đi bộ trên sàn**, đặt ngay hướng đi.
4. Thang máy / cầu thang: ở sảnh mỗi tầng, đặt **trên cửa thang** một hotspot cho **mỗi tầng** đến được, đặt tên
   "Lên tầng 2", "Xuống tầng G"... Đặt cạnh nhau, không chồng lên nhau.
5. Hành lang: nối các đoạn hành lang bằng lối đi bộ; ở mỗi cửa phòng đặt hotspot **vào phòng** (trỏ tới cảnh bắt
   đầu của phòng) **ngay trên cửa**.
6. Trong phòng: nối các góc (phòng ngủ, phòng tắm, ban công...) bằng lối đi bộ (hoặc điểm bấm ở cửa ban công);
   ở cảnh có cửa ra, đặt hotspot **ra hành lang** trên cửa.
7. Mỗi lối nên có **chiều về**: chọn hotspot rồi bấm **Tạo hotspot quay lại**, sau đó mở cảnh kia chỉnh vị trí.
8. Thêm hotspot **Thông tin** cho những thứ đáng giới thiệu.
9. Bật **Xem như khách** để đi thử, sửa chỗ chưa ổn, rồi **Lưu hotspot** (Ctrl+S) cho từng panorama.

## 6. Xem như khách

Nút **Xem như khách** trên thanh công cụ (phím V) cho thấy panorama đúng như khách thấy: mũi tên đi bộ dưới
chân, điểm bấm với biểu tượng i / cầu thang / cánh cửa, con trỏ trên sàn. Bấm một lối đi thì editor mở panorama
đích (như khách đi sang). Ở chế độ này không đặt hay kéo hotspot được; bấm lại nút (hoặc Esc) để về sửa.
Bản xem dùng cả những thay đổi **chưa lưu** của panorama đang mở.

## 7. Đặt tên

- **Tên panorama khu chung nên ghi tầng:** "Tầng G – Sảnh lễ tân", "Hành lang tầng 1 – phòng 101 & 102",
  "Sảnh thang máy tầng 2". Viewer đọc tầng từ tên để nhận ra lối **lên/xuống tầng** (vẽ hình cầu thang).
  Không ghi tầng thì đặt nhãn hotspot có chữ "Lên tầng …" / "Xuống tầng …".
- **Tên panorama trong phòng:** "Phòng 101 – Phòng ngủ". Bảng khu vực của khách tự bỏ phần "Phòng 101 –".
- **Nhãn hotspot:** ngắn, nói nơi đến: "Hành lang", "Nhà hàng buffet sáng", "Lên tầng 2". Nhãn cửa phòng và
  "Ra hành lang" do viewer tự đặt, nhãn bạn gõ cho 2 loại này chỉ hiện trong editor.
- Điền thêm **tiếng Anh** (tab EN); bỏ trống thì khách dùng tiếng Anh thấy tiếng Việt.

## 8. Luật liên kết

- Panorama **khu chung** đi tới được khu chung khác hoặc **mọi** phòng.
- Panorama **của một phòng** chỉ đi tới khu chung hoặc các panorama **cùng phòng** (sang phòng khác phải ra hành
  lang). Danh sách đích đã lọc sẵn theo luật này; máy chủ cũng kiểm lại khi lưu.
- Không trỏ về chính nó. Tối đa 50 hotspot mỗi panorama.

## 9. Phím tắt

| Phím | Việc |
|---|---|
| N / I | Đặt hotspot chuyển cảnh / thông tin (bấm lên ảnh để đặt) |
| V | Bật/tắt Xem như khách |
| Esc | Huỷ đặt điểm; thoát Xem như khách |
| Kéo marker | Dời hotspot |
| Delete | Xoá hotspot đang chọn |
| Ctrl+D | Nhân bản hotspot |
| Ctrl+S | Lưu hotspot của panorama đang mở |
| Ctrl+Z / Ctrl+Y | Hoàn tác / Làm lại |
| + / − / 0 | Phóng to / thu nhỏ / đặt lại góc nhìn |
| F | Chế độ tập trung (ẩn 2 bảng) |

## 10. Kiểm tra trước khi xong

- Mọi phòng có panorama đều **không có ⚠** (có lối từ hành lang vào).
- Khu chung và từng phòng đều có **cảnh bắt đầu**.
- Mỗi lối có chiều về; đi thử bằng **Xem như khách** từ sảnh tới từng phòng và quay ra.
- Lối đi bộ nằm dưới đường sàn và đúng hướng; cửa phòng, cửa thang, cửa ra nằm trên cửa.
- Không có hai điểm bấm chồng nhãn lên nhau.
- Đã **Lưu** (trạng thái trên thanh trên là "Đã lưu").

## 11. Lỗi thường gặp

| Hiện tượng | Cách sửa |
|---|---|
| Lối lên tầng lại hiện thành mũi tên dưới sàn | Hotspot đang nằm dưới đường sàn — kéo lên cửa thang |
| Lối đi bộ lại hiện thành điểm bấm hình cửa | Hotspot nằm trên đường sàn — kéo xuống sàn |
| Lối sang tầng khác hiện hình cánh cửa thay vì cầu thang | Tên 2 panorama không ghi tầng — sửa tên, hoặc nhãn có "Lên tầng …" |
| Phòng có ⚠ | Chưa có hotspot nào từ hành lang vào phòng — thêm hotspot vào phòng ở cửa phòng |
| Không chọn được panorama đích | Vi phạm luật liên kết (mục 8) |
| Đổi panorama khác bị hỏi "chưa lưu" | Lưu (Ctrl+S) hoặc chấp nhận bỏ thay đổi |
