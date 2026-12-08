import type { HotspotInput, HotspotType, TourHotspot } from "@/lib/tour/types";
import type { Translate } from "@/components/i18n/LanguageProvider";

// Bản nháp hotspot đang sửa trong editor — chưa lưu lên server. `key` chỉ là
// định danh cục bộ để React/selection phân biệt các hotspot (kể cả hotspot
// vừa tạo, chưa có id thật từ server).
export interface HotspotDraft extends HotspotInput {
  key: string;
  /** Lưu xong thì tự tạo lối quay về trong ảnh đích (chỉ ở bản nháp, không gửi lên server). */
  withReturn?: boolean;
}

export function toDrafts(hotspots: TourHotspot[]): HotspotDraft[] {
  return hotspots.map((h) => ({
    key: h.id,
    type: h.type,
    yaw: h.yaw,
    pitch: h.pitch,
    nameVi: h.nameVi,
    nameEn: h.nameEn ?? "",
    descriptionVi: h.descriptionVi ?? "",
    descriptionEn: h.descriptionEn ?? "",
    targetSceneId: h.targetSceneId,
  }));
}

export function toInputs(drafts: HotspotDraft[]): HotspotInput[] {
  return drafts.map((d) => ({
    type: d.type,
    yaw: d.yaw,
    pitch: d.pitch,
    nameVi: d.nameVi.trim(),
    nameEn: d.nameEn.trim(),
    descriptionVi: d.descriptionVi.trim(),
    descriptionEn: d.descriptionEn.trim(),
    targetSceneId: d.type === "NAVIGATION" ? d.targetSceneId : null,
  }));
}

export function newDraft(type: HotspotType, yaw: number, pitch: number): HotspotDraft {
  return {
    key: crypto.randomUUID(),
    type,
    yaw,
    pitch,
    nameVi: "",
    nameEn: "",
    descriptionVi: "",
    descriptionEn: "",
    targetSceneId: null,
    withReturn: type === "NAVIGATION",
  };
}

// Trả về thông báo lỗi đầu tiên tìm thấy (để chặn lưu và chỉ đúng hotspot
// sai), hoặc null nếu hợp lệ. Server vẫn kiểm lại — đây chỉ để phản hồi nhanh.
export function validateDrafts(drafts: HotspotDraft[], t: Translate): string | null {
  for (let i = 0; i < drafts.length; i++) {
    const d = drafts[i];
    if (d.type === "NAVIGATION" && !d.targetSceneId) {
      return t(d.nameVi ? "tour.draft.noTargetNamed" : "tour.draft.noTarget", { n: i + 1, name: d.nameVi });
    }
    if (!d.nameVi.trim()) return t("tour.draft.noName", { n: i + 1 });
  }
  return null;
}
