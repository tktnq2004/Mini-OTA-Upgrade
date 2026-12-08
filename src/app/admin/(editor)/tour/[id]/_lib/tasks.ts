import { resolveNavKind } from "@/lib/tour/navKind";
import type { TourScene } from "@/lib/tour/types";
import type { Translate } from "@/components/i18n/LanguageProvider";
import { hasLinkTo, type PlaceTool } from "./tools";

export type TaskKind = "ROOM_NO_DOOR" | "DEAD_END" | "NO_RETURN" | "NO_EN_NAME";

// Một việc còn thiếu của tour, kèm cách làm: mở ảnh nào, bật sẵn nút nào, nối sẵn tới đâu.
export interface EditorTask {
  id: string;
  kind: TaskKind;
  title: string;
  detail: string;
  /** Ảnh cần mở để làm việc này. */
  sceneId: string;
  /** Nút gắn bật sẵn khi bấm "Làm". */
  tool?: PlaceTool;
  /** Điểm đặt ra sẽ nối sẵn tới ảnh này. */
  targetSceneId?: string;
  /** Mở thẻ tên ảnh (đặt tên tiếng Anh). */
  openSceneCard?: boolean;
}

export interface TourIssues {
  tasks: EditorTask[];
  /** Ảnh có việc còn thiếu (chấm cam ở danh sách). */
  sceneIds: Set<string>;
  /** Phòng có ảnh nhưng chưa có cửa nào từ ngoài dẫn vào. */
  unreachableRooms: Set<number>;
}

interface RoomLike {
  id: number;
  name: string;
}

// Hành lang có cửa vào phòng này: ảnh khu chung có tên chứa số phòng ("Hành lang tầng 1 – phòng 101 &
// 102"), không thì ảnh khu chung cùng tầng (số phòng 203 -> tầng 2), không nữa thì ảnh khu chung đầu tiên.
function guessHallway(room: RoomLike, hotelScenes: TourScene[]): TourScene | undefined {
  const num = room.name.match(/\d+/)?.[0];
  if (num) {
    const byNumber = hotelScenes.find((s) => new RegExp(`\\b${num}\\b`).test(s.nameVi));
    if (byNumber) return byNumber;
    const floor = Number(num) >= 100 ? String(Math.floor(Number(num) / 100)) : null;
    const byFloor = floor ? hotelScenes.find((s) => new RegExp(`tầng\\s*${floor}\\b`, "i").test(s.nameVi)) : undefined;
    if (byFloor) return byFloor;
  }
  return hotelScenes[0];
}

// Hàm thuần: những việc còn thiếu để tour đi được trọn vẹn, tính trên dữ liệu ĐÃ LƯU.
// Thứ tự = mức quan trọng: phòng không vào được > ảnh cụt > lối một chiều > thiếu tên tiếng Anh.
export function computeIssues(scenes: TourScene[], rooms: RoomLike[], t: Translate): TourIssues {
  const tasks: EditorTask[] = [];
  const sceneIds = new Set<string>();
  const unreachableRooms = new Set<number>();
  const byId = new Map(scenes.map((s) => [s.id, s]));
  const hotelScenes = scenes.filter((s) => s.roomId === null);

  for (const room of rooms) {
    const own = scenes.filter((s) => s.roomId === room.id);
    if (own.length === 0) continue;
    const reachable = scenes.some(
      (s) => s.roomId !== room.id && s.hotspots.some((h) => h.type === "NAVIGATION" && byId.get(h.targetSceneId ?? "")?.roomId === room.id)
    );
    if (reachable) continue;
    unreachableRooms.add(room.id);
    const entry = own.find((s) => s.entry) ?? own[0];
    const hall = guessHallway(room, hotelScenes);
    if (!hall) continue;
    tasks.push({
      id: `door:${room.id}`,
      kind: "ROOM_NO_DOOR",
      title: t("tour.task.noDoor", { room: room.name }),
      detail: t("tour.task.noDoorDetail", { scene: hall.nameVi }),
      sceneId: hall.id,
      tool: "DOOR",
      targetSceneId: entry.id,
    });
  }

  for (const scene of scenes) {
    if (scene.hotspots.some((h) => h.type === "NAVIGATION")) continue;
    sceneIds.add(scene.id);
    const sameArea = scenes.some((s) => s.id !== scene.id && s.roomId === scene.roomId);
    tasks.push({
      id: `dead:${scene.id}`,
      kind: "DEAD_END",
      title: t("tour.task.deadEnd", { scene: scene.nameVi }),
      detail: t("tour.task.deadEndDetail"),
      sceneId: scene.id,
      tool: sameArea ? "WALK" : "DOOR",
    });
  }

  const seen = new Set<string>();
  for (const source of scenes) {
    for (const h of source.hotspots) {
      if (h.type !== "NAVIGATION" || !h.targetSceneId) continue;
      const target = byId.get(h.targetSceneId);
      if (!target || hasLinkTo(target, source.id)) continue;
      // Lối ra hành lang của phòng chưa có cửa vào: đã nằm trong việc "chưa có cửa vào", khỏi báo 2 lần.
      if (target.roomId === null && source.roomId !== null && unreachableRooms.has(source.roomId)) continue;
      const key = `${target.id}>${source.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      sceneIds.add(target.id);
      tasks.push({
        id: `back:${key}`,
        kind: "NO_RETURN",
        title: t("tour.task.noReturn", { target: target.nameVi, source: source.nameVi }),
        detail: t("tour.task.noReturnDetail"),
        sceneId: target.id,
        tool: resolveNavKind(source, target, h.pitch) === "WALK" ? "WALK" : "DOOR",
        targetSceneId: source.id,
      });
    }
  }

  const noEn = scenes.filter((s) => !s.nameEn?.trim());
  if (noEn.length > 0) {
    tasks.push({
      id: "en-names",
      kind: "NO_EN_NAME",
      title: t("tour.task.noEnName", { count: noEn.length }),
      detail: t("tour.task.noEnNameDetail"),
      sceneId: noEn[0].id,
      openSceneCard: true,
    });
  }

  return { tasks, sceneIds, unreachableRooms };
}
