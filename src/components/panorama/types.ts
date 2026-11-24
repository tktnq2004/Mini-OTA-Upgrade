// Kiến trúc dữ liệu port từ dự án React Native trước đó của người dùng
// (github.com/tktnq2004/PanoraStay) — giữ nguyên toạ độ hotspot (đã hiệu
// chỉnh thủ công khớp từng ảnh), chỉ đổi imageUrl từ require() sang URL string
// thường vì web không cần cơ chế resolve asset của Expo.
//
// Đặt tên "PanoramaTour" thay vì "Room" (như bản gốc) để không đụng tên với
// Room (phòng khách sạn để đặt) đã có sẵn ở src/data/rooms.data.ts — hai khái
// niệm hoàn toàn khác nhau dù trùng chữ ở bản gốc.

import type { NavKind } from "@/lib/tour/types";

export interface PanoramaHotspot {
    id: string;
    type: "INFO" | "NAVIGATION";
    name: string;
    description?: string;
    targetSceneId?: string;
    /** Chỉ NAVIGATION: kiểu đi lại đã suy ra (lib/tour/navKind.ts). Thiếu = đi bộ (tour mẫu). */
    kind?: NavKind;
    /** Toạ độ 3D trên mặt cầu panorama — đã hiệu chỉnh thủ công khớp ảnh, không tự sinh. */
    position: [number, number, number];
}

export interface PanoramaScene {
    id: string;
    name: string;
    imageUrl: string;
    /** Phương vị thật (độ, 0 = Bắc) của yaw 0 trong ảnh này — để giữ hướng nhìn khi đổi cảnh. */
    heading?: number;
    /** Cảnh của phòng nào; thiếu/null = khu chung của khách sạn. */
    roomId?: number | null;
    hotspots: PanoramaHotspot[];
}

export interface PanoramaTour {
    id: string;
    /** id khách sạn trong data khách sạn của MiniOTA — dùng để gắn nút "Xem 360°" đúng chỗ. */
    hotelId: number;
    scenes: PanoramaScene[];
}

export interface HotspotItem {
    id: string;
    name: string;
    position: [number, number, number];
    type: "INFO" | "NAVIGATION";
    onPress: () => void;
    /** Editor: hotspot đang được chọn — marker được làm nổi bật. */
    selected?: boolean;
    /** Chỉ có ở hotspot NAVIGATION: ảnh + tên scene đích, hiện thẻ xem trước khi giữ chuột/tay lên hotspot. */
    previewImageUrl?: string;
    previewLabel?: string;
    /** Viewer công khai: WALK = chevron trên sàn, còn lại = điểm bấm chung có biểu tượng theo loại.
     *  Editor bỏ trống = marker cũ. */
    kind?: NavKind | "INFO";
    /** Editor: vẽ cả lối đi bộ thành điểm bấm tại điểm gắn (để chọn/kéo), không thành chevron trên sàn. */
    asPoint?: boolean;
    /** Lối sang tầng khác (thang máy / cầu thang): điểm bấm vẽ biểu tượng cầu thang. */
    floorChange?: boolean;
    /** Cửa phòng: hạng phòng (thẻ xem trước). */
    plateSubtitle?: string;
    /** Cửa phòng: giá/đêm (thẻ xem trước). */
    previewMeta?: string;
}

/** Góc nhìn camera (độ). */
export interface PanoramaView {
    yaw: number;
    pitch: number;
    fov: number;
}

export interface ProjectedHotspot extends HotspotItem {
    screenX: number;
    screenY: number;
    visible: boolean;
    /** Pitch thật của điểm (độ). */
    pitch: number;
    /** Chỉ WALK: các đỉnh (px màn hình) của chevron nằm trên sàn quanh chân người xem. */
    floorPoints?: [number, number][];
}
