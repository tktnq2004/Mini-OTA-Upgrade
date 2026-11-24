import type { NavKind } from "./types";

interface Scope {
  /** null = cảnh cấp khách sạn (sảnh, hành lang); có giá trị = cảnh của phòng đó. */
  roomId: number | null;
}

/** Hotspot chuyển cảnh đặt thấp hơn góc này (độ) là đặt trên sàn -> lối đi bộ. */
export const FLOOR_PITCH = -10;

// Viewer vẽ hotspot chuyển cảnh theo chỗ admin đặt nó, admin không phải chọn thêm gì:
//  - khách sạn -> phòng: cửa phòng (DOOR); phòng -> khách sạn: ra hành lang (EXIT);
//  - trong cùng khu vực, đặt trên sàn: đi bộ (WALK) — chevron trên sàn kiểu Street View;
//  - còn lại (đặt ở cửa, tường, cửa thang máy, chân cầu thang...): điểm bấm có nhãn (LINK).
export function resolveNavKind(source: Scope, target: Scope, pitch: number): NavKind {
  if (source.roomId === null && target.roomId !== null) return "DOOR";
  if (source.roomId !== null && target.roomId === null) return "EXIT";
  return pitch <= FLOOR_PITCH ? "WALK" : "LINK";
}

const FLOOR_RE = /(?:tầng|floor|level)\s*(G|\d+)\b/i;

/** Tầng đọc từ tên ("Tầng G – Sảnh lễ tân", "Sảnh thang máy tầng 1"); null nếu tên không ghi tầng. */
export function floorOf(name: string): string | null {
  const m = name.match(FLOOR_RE);
  return m ? m[1].toUpperCase() : null;
}

// Lối này đưa khách sang tầng khác (thang máy hay cầu thang đều vậy): tên 2 cảnh ghi 2 tầng khác nhau,
// hoặc nhãn hotspot nói "lên/xuống tầng". Viewer vẽ biểu tượng cầu thang cho lối này.
export function changesFloor(sourceName: string, targetName: string, label: string): boolean {
  const a = floorOf(sourceName);
  const b = floorOf(targetName);
  if (a && b) return a !== b;
  return /\b(lên|xuống)\s+tầng\b|\b(up|down)\s+to\s+(floor|level)\b/i.test(label);
}
