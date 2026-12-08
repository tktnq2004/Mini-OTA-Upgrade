import { describe, expect, it } from "vitest";
import type { TourHotspot, TourScene } from "@/lib/tour/types";
import { autoLabel, shortSceneName, snapPitch, targetGroups, toolOf } from "./tools";
import { computeIssues } from "./tasks";
import { buildSiteMap } from "./siteMap";
import { translate, type Translate } from "@/components/i18n/LanguageProvider";

const t: Translate = (key, params) => translate("vi", key, params);

let n = 0;
const link = (targetSceneId: string, pitch = -20): TourHotspot => ({
  id: `h${n++}`,
  type: "NAVIGATION",
  yaw: 0,
  pitch,
  nameVi: "x",
  nameEn: null,
  descriptionVi: null,
  descriptionEn: null,
  targetSceneId,
});
const scene = (id: string, nameVi: string, roomId: number | null, hotspots: TourHotspot[] = [], extra: Partial<TourScene> = {}): TourScene => ({
  id,
  mediaId: id,
  imageUrl: `https://img/${id}.jpg`,
  roomId,
  nameVi,
  nameEn: `${nameVi} EN`,
  entry: false,
  sortOrder: 0,
  heading: null,
  hotspots,
  ...extra,
});
const rooms = [
  { id: 101, name: "Phòng 101" },
  { id: 102, name: "Phòng 102" },
];
const roomName = (id: number) => rooms.find((r) => r.id === id)?.name ?? `#${id}`;

// Sảnh G <-> Thang máy T1 <-> Hành lang T1 (101 & 102); hành lang có cửa vào 101 (2 chiều), chưa có cửa vào 102.
const tour = (): TourScene[] => [
  scene("lobby", "Tầng G – Sảnh lễ tân", null, [link("lift1", -3)], { entry: true }),
  scene("lift1", "Sảnh thang máy tầng 1", null, [link("lobby", -3), link("hall1")]),
  scene("hall1", "Hành lang tầng 1 – phòng 101 & 102", null, [link("lift1"), link("p101a", 0)]),
  scene("p101a", "Phòng 101 – Phòng chính", 101, [link("hall1", 0), link("p101b")], { entry: true }),
  scene("p101b", "Phòng 101 – Phòng ngủ", 101, [link("p101a")]),
  scene("p102a", "Phòng 102 – Phòng chính", 102, [link("hall1", 0)], { entry: true }),
];

describe("nút gắn", () => {
  it("lối đi luôn trên sàn, cửa luôn trên đường sàn, thông tin giữ nguyên", () => {
    expect(snapPitch("WALK", 5)).toBe(-14);
    expect(snapPitch("WALK", -30)).toBe(-30);
    expect(snapPitch("DOOR", -25)).toBe(-6);
    expect(snapPitch("DOOR", 3)).toBe(3);
    expect(snapPitch("INFO", -40)).toBe(-40);
  });

  it("điểm đã đặt thuộc nút nào", () => {
    const [lobby, lift1, hall1, p101a] = tour();
    expect(toolOf({ type: "NAVIGATION", pitch: -20, targetSceneId: "hall1" }, lift1, hall1)).toBe("WALK");
    expect(toolOf({ type: "NAVIGATION", pitch: -3, targetSceneId: "lift1" }, lobby, lift1)).toBe("DOOR");
    // Hành lang -> phòng luôn là cửa, đặt ở đâu cũng vậy.
    expect(toolOf({ type: "NAVIGATION", pitch: -30, targetSceneId: "p101a" }, hall1, p101a)).toBe("DOOR");
    expect(toolOf({ type: "INFO", pitch: 0, targetSceneId: null }, hall1, undefined)).toBe("INFO");
  });

  it("nơi đến: lối đi chỉ trong cùng khu; cửa ở hành lang đưa phòng lên trước", () => {
    const s = tour();
    const hall1 = s[2];
    const walk = targetGroups("WALK", hall1, s, [101, 102], roomName, t);
    expect(walk.flatMap((g) => g.scenes.map((x) => x.id))).toEqual(["lobby", "lift1"]);
    expect(walk.map((g) => g.label)).toEqual(["Tầng G", "Tầng 1"]);
    const door = targetGroups("DOOR", hall1, s, [101, 102], roomName, t);
    expect(door.map((g) => g.label)).toEqual(["Phòng 101", "Phòng 102", "Tầng G", "Tầng 1"]);
    // Ảnh bắt đầu của phòng đứng đầu nhóm.
    expect(door[0].scenes[0].id).toBe("p101a");
    // Trong phòng: lối đi chỉ sang góc khác của cùng phòng; cửa ra khu chung trước.
    const p101b = s[4];
    expect(targetGroups("WALK", p101b, s, [101, 102], roomName, t).flatMap((g) => g.scenes.map((x) => x.id))).toEqual(["p101a"]);
    expect(targetGroups("DOOR", p101b, s, [101, 102], roomName, t).map((g) => g.label)).toEqual(["Tầng G", "Tầng 1", "Phòng 101"]);
  });

  it("nhãn tự điền", () => {
    const [lobby, lift1, hall1, p101a] = tour();
    expect(autoLabel(hall1, p101a, roomName)).toEqual({ vi: "Phòng 101", en: "Phòng 101" });
    expect(autoLabel(p101a, hall1, roomName).vi).toBe("Ra hành lang");
    expect(autoLabel(lobby, lift1, roomName)).toEqual({ vi: "Lên tầng 1", en: "Up to floor 1" });
    expect(autoLabel(lift1, lobby, roomName)).toEqual({ vi: "Xuống tầng G", en: "Down to floor G" });
    expect(autoLabel(lift1, hall1, roomName).vi).toBe("Hành lang tầng 1 – phòng 101 & 102");
    expect(shortSceneName("Tầng G – Sảnh chờ")).toBe("Sảnh chờ");
    expect(shortSceneName("Phòng 101 – Phòng ngủ")).toBe("Phòng ngủ");
  });
});

describe("việc còn thiếu", () => {
  it("phòng chưa có cửa vào -> gắn cửa ở hành lang có số phòng, nối sẵn tới ảnh bắt đầu", () => {
    const issues = computeIssues(tour(), rooms, t);
    const door = issues.tasks.find((task) => task.kind === "ROOM_NO_DOOR");
    expect(door).toMatchObject({ title: "Phòng 102 chưa có cửa vào", sceneId: "hall1", tool: "DOOR", targetSceneId: "p102a" });
    expect([...issues.unreachableRooms]).toEqual([102]);
  });

  it("lối một chiều -> mở ảnh bên kia, bật đúng nút, nối sẵn về", () => {
    const s = tour();
    s[1].hotspots = [link("hall1")]; // thang máy T1 không còn lối về sảnh G
    const back = computeIssues(s, rooms, t).tasks.filter((task) => task.kind === "NO_RETURN");
    expect(back).toEqual([expect.objectContaining({ sceneId: "lift1", targetSceneId: "lobby", tool: "DOOR" })]);
  });

  it("ảnh cụt và thiếu tên tiếng Anh; tour đủ thì không còn việc", () => {
    const s = tour();
    s.push(scene("rest", "Tầng G – Nhà hàng", null, [], { nameEn: null }));
    const issues = computeIssues(s, rooms, t);
    expect(issues.tasks.map((task) => task.kind)).toEqual(["ROOM_NO_DOOR", "DEAD_END", "NO_EN_NAME"]);
    expect(issues.sceneIds.has("rest")).toBe(true);

    const full = tour();
    full[2].hotspots.push(link("p102a", 0));
    expect(computeIssues(full, rooms, t).tasks).toEqual([]);
  });
});

describe("sơ đồ khách sạn", () => {
  it("xếp theo tầng, phòng nằm dưới hành lang có cửa vào, phòng chưa nối đoán tầng theo số", () => {
    const map = buildSiteMap(tour(), rooms, t);
    expect(map.floors.map((f) => f.label)).toEqual(["Tầng G", "Tầng 1"]);
    const t1 = map.floors[1];
    expect(t1.nodes.map((n) => n.sceneId)).toEqual(["lift1", "hall1"]);
    expect(t1.rooms.map((r) => [r.label, r.reachable, r.sceneId])).toEqual([
      ["Phòng 101", true, "p101a"],
      ["Phòng 102", false, "p102a"],
    ]);
    expect(map.edges).toContainEqual({ from: "lobby", to: "lift1", twoWay: true });
    expect(map.edges).toContainEqual({ from: "hall1", to: "room:101", twoWay: true });
    expect(map.edges.some((e) => e.to === "room:102")).toBe(false);
  });

  it("lối một chiều là nét đứt", () => {
    const s = tour();
    s[0].hotspots = [];
    expect(buildSiteMap(s, rooms, t).edges).toContainEqual({ from: "lift1", to: "lobby", twoWay: false });
  });
});
