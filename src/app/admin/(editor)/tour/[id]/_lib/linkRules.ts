import type { TourScene } from "@/lib/tour/types";

// Luật liên kết giữa các panorama (cùng luật với TourService.assertLinkAllowed ở
// backend — BE vẫn kiểm lại khi lưu, đây chỉ để UI không đưa ra lựa chọn sai):
//  - panorama CẤP HOTEL (hành lang, sảnh) -> tới panorama cấp hotel hoặc của MỌI
//    phòng (hành lang phải dẫn được vào phòng);
//  - panorama của PHÒNG R -> chỉ tới panorama cấp hotel hoặc của chính phòng R
//    (muốn sang phòng khác phải quay ra hành lang);
//  - không tự trỏ về chính mình.
export function isLinkAllowed(source: TourScene, target: TourScene): boolean {
  if (source.id === target.id) return false;
  if (source.roomId === null) return true;
  return target.roomId === null || target.roomId === source.roomId;
}
