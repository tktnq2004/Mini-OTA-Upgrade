import { FLOOR_PITCH, floorOf, resolveNavKind } from "@/lib/tour/navKind";
import type { TourScene } from "@/lib/tour/types";
import type { Translate } from "@/components/i18n/LanguageProvider";
import { isLinkAllowed } from "./linkRules";

// 3 nút gắn của editor, gọi bằng lời thường. Dữ liệu vẫn chỉ có 2 loại hotspot (NAVIGATION / INFO);
// "Lối đi" và "Cửa" đều là NAVIGATION — khác nhau ở CHỖ ĐẶT (viewer suy ra kiểu vẽ từ đó, xem
// lib/tour/navKind.ts). Nút chỉ giúp người dựng tour đặt đúng chỗ, không thêm trường dữ liệu nào.
export type PlaceTool = "WALK" | "DOOR" | "INFO";
export type EditorTool = "ROTATE" | PlaceTool;

/** Lối đi luôn nằm dưới đường sàn ít nhất bấy nhiêu độ (để không lơ lửng sát mép đường sàn). */
export const WALK_MAX_PITCH = FLOOR_PITCH - 4;
/** Cửa luôn nằm trên đường sàn ít nhất bấy nhiêu độ. */
export const DOOR_MIN_PITCH = FLOOR_PITCH + 4;

// Bấm lệch vùng thì kéo về đúng vùng, giữ nguyên hướng (yaw): lối đi bấm lên tường vẫn thành mũi
// tên trên sàn theo hướng đó; cửa bấm xuống sàn vẫn thành điểm bấm ở cửa.
export function snapPitch(tool: PlaceTool, pitch: number): number {
  if (tool === "WALK") return Math.min(pitch, WALK_MAX_PITCH);
  if (tool === "DOOR") return Math.max(pitch, DOOR_MIN_PITCH);
  return pitch;
}

interface DraftLike {
  type: "NAVIGATION" | "INFO";
  pitch: number;
  targetSceneId: string | null;
}

// Một điểm đã đặt thuộc nút nào: Thông tin; Lối đi = khách thấy mũi tên trên sàn; còn lại là Cửa
// (cửa phòng, ra hành lang, cửa thang máy, ban công...).
export function toolOf(draft: DraftLike, current: TourScene, target: TourScene | undefined): PlaceTool {
  if (draft.type === "INFO") return "INFO";
  if (!target) return draft.pitch <= FLOOR_PITCH ? "WALK" : "DOOR";
  return resolveNavKind(current, target, draft.pitch) === "WALK" ? "WALK" : "DOOR";
}

export const TOOL_LABEL_KEY: Record<PlaceTool, string> = { WALK: "tour.tool.walk", DOOR: "tour.tool.door", INFO: "tour.tool.info" };

export interface TargetGroup {
  label: string;
  scenes: TourScene[];
}

const FLOOR_ORDER = (f: string | null) => (f === null ? 1e6 : f === "G" ? -1 : Number(f));

/** "Tầng G", "Tầng 1"… theo tên ảnh; ảnh không ghi tầng vào nhóm "Khu chung". */
export function floorLabel(scene: TourScene, t: Translate): string {
  const f = floorOf(scene.nameVi);
  return f ? t("tour.floor", { floor: f }) : t("tour.commonArea");
}

function byFloor(list: TourScene[], t: Translate): TargetGroup[] {
  const groups = new Map<string, { order: number; scenes: TourScene[] }>();
  for (const s of list) {
    const label = floorLabel(s, t);
    const g = groups.get(label) ?? { order: FLOOR_ORDER(floorOf(s.nameVi)), scenes: [] };
    g.scenes.push(s);
    groups.set(label, g);
  }
  return [...groups.entries()].sort((a, b) => a[1].order - b[1].order).map(([label, g]) => ({ label, scenes: g.scenes }));
}

// Nơi đến chọn được cho từng nút, đã lọc theo luật liên kết và xếp theo thứ người dựng tour cần:
//  - Lối đi: chỉ trong cùng khu (khu chung -> khu chung, trong phòng -> cùng phòng);
//  - Cửa ở khu chung: các phòng trước (cửa phòng là việc chính ở hành lang), rồi khu chung (thang máy...);
//  - Cửa trong phòng: ra khu chung trước, rồi các góc khác của chính phòng (ban công...).
// Trong mỗi phòng, ảnh bắt đầu đứng đầu.
export function targetGroups(
  tool: "WALK" | "DOOR",
  current: TourScene,
  scenes: TourScene[],
  roomOrder: number[],
  roomName: (roomId: number) => string,
  t: Translate
): TargetGroup[] {
  const allowed = scenes.filter((s) => isLinkAllowed(current, s));
  const hotel = byFloor(allowed.filter((s) => s.roomId === null), t);
  const roomGroup = (roomId: number): TargetGroup | null => {
    const list = allowed.filter((s) => s.roomId === roomId).sort((a, b) => Number(b.entry) - Number(a.entry));
    return list.length > 0 ? { label: roomName(roomId), scenes: list } : null;
  };

  if (tool === "WALK") {
    if (current.roomId === null) return hotel;
    const own = roomGroup(current.roomId);
    return own ? [own] : [];
  }
  if (current.roomId !== null) {
    const own = roomGroup(current.roomId);
    return own ? [...hotel, own] : hotel;
  }
  const ids = [...roomOrder, ...allowed.map((s) => s.roomId).filter((id): id is number => id !== null && !roomOrder.includes(id))];
  const rooms = [...new Set(ids)].map(roomGroup).filter((g): g is TargetGroup => g !== null);
  return [...rooms, ...hotel];
}

/** "Tầng G – Sảnh chờ" -> "Sảnh chờ"; "Phòng 101 – Phòng ngủ" -> "Phòng ngủ". */
export function shortSceneName(name: string): string {
  const [head, ...rest] = name.split(" – ");
  return rest.length > 0 && /^(tầng|phòng|floor|room)\b/i.test(head.trim()) ? rest.join(" – ") : name;
}

const floorRank = (f: string) => (f === "G" ? 0 : Number(f));

// Nhãn tự điền khi chọn nơi đến, để người dựng tour khỏi phải gõ. Cửa phòng và "Ra hành lang" viewer
// tự đặt nhãn lại, nhãn này chỉ hiện trong editor.
export function autoLabel(current: TourScene, target: TourScene, roomName: (roomId: number) => string): { vi: string; en: string } {
  if (current.roomId === null && target.roomId !== null) {
    const name = roomName(target.roomId);
    return { vi: name, en: name };
  }
  if (current.roomId !== null && target.roomId === null) return { vi: "Ra hành lang", en: "Back to hallway" };
  const a = floorOf(current.nameVi);
  const b = floorOf(target.nameVi);
  if (a && b && a !== b) {
    const up = floorRank(b) > floorRank(a);
    return { vi: `${up ? "Lên" : "Xuống"} tầng ${b}`, en: `${up ? "Up" : "Down"} to floor ${b}` };
  }
  return { vi: shortSceneName(target.nameVi), en: target.nameEn ? shortSceneName(target.nameEn) : "" };
}

/** Panorama `from` đã có lối nào dẫn về `to` chưa. */
export function hasLinkTo(from: TourScene, toId: string): boolean {
  return from.hotspots.some((h) => h.type === "NAVIGATION" && h.targetSceneId === toId);
}
