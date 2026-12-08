import { floorOf } from "@/lib/tour/navKind";
import type { TourScene } from "@/lib/tour/types";
import type { Translate } from "@/components/i18n/LanguageProvider";
import { hasLinkTo, shortSceneName } from "./tools";

// Sơ đồ khách sạn: mỗi tầng 1 dải; trên dải là các ảnh khu chung của tầng đó, dưới là các phòng
// (mỗi phòng 1 ô, bấm vào mở ảnh bắt đầu của phòng). Đường nối = có lối đi giữa 2 ô.

export interface MapNode {
  /** Khoá vẽ: id ảnh khu chung, hoặc `room:<id>`. */
  key: string;
  sceneId: string;
  label: string;
  imageUrl: string;
}

export interface MapRoom extends MapNode {
  roomId: number;
  /** Đã có cửa từ khu chung vào phòng. */
  reachable: boolean;
}

export interface MapFloor {
  key: string;
  label: string;
  nodes: MapNode[];
  rooms: MapRoom[];
}

export interface MapEdge {
  from: string;
  to: string;
  /** Đi được cả 2 chiều. Một chiều thì vẽ nét đứt (còn thiếu lối quay về). */
  twoWay: boolean;
}

export interface SiteMap {
  floors: MapFloor[];
  edges: MapEdge[];
}

interface RoomLike {
  id: number;
  name: string;
}

const OTHER = "?";
const rank = (f: string) => (f === OTHER ? 1e6 : f === "G" ? -1 : Number(f));

// Tầng của phòng chưa nối với hành lang nào: đoán theo số phòng (203 -> tầng 2).
function floorFromRoomName(name: string): string | null {
  const num = Number(name.match(/\d+/)?.[0]);
  return Number.isFinite(num) && num >= 100 ? String(Math.floor(num / 100)) : null;
}

export function buildSiteMap(scenes: TourScene[], rooms: RoomLike[], t: Translate): SiteMap {
  const byId = new Map(scenes.map((s) => [s.id, s]));
  const floors = new Map<string, MapFloor>();
  const floorFor = (key: string) => {
    let f = floors.get(key);
    if (!f) {
      f = { key, label: key === OTHER ? t("tour.otherCommonArea") : t("tour.floor", { floor: key }), nodes: [], rooms: [] };
      floors.set(key, f);
    }
    return f;
  };

  const hotelScenes = scenes.filter((s) => s.roomId === null);
  const floorOfScene = new Map<string, string>();
  for (const s of hotelScenes) {
    const key = floorOf(s.nameVi) ?? OTHER;
    floorOfScene.set(s.id, key);
    floorFor(key).nodes.push({ key: s.id, sceneId: s.id, label: shortSceneName(s.nameVi), imageUrl: s.imageUrl });
  }

  const edges: MapEdge[] = [];
  const pair = new Set<string>();
  for (const a of hotelScenes) {
    for (const h of a.hotspots) {
      const b = byId.get(h.targetSceneId ?? "");
      if (h.type !== "NAVIGATION" || !b || b.roomId !== null) continue;
      const id = [a.id, b.id].sort().join("|");
      if (pair.has(id)) continue;
      pair.add(id);
      edges.push({ from: a.id, to: b.id, twoWay: hasLinkTo(b, a.id) });
    }
  }

  for (const room of rooms) {
    const own = scenes.filter((s) => s.roomId === room.id);
    if (own.length === 0) continue;
    const ownIds = new Set(own.map((s) => s.id));
    const hosts = hotelScenes.filter((s) => s.hotspots.some((h) => h.type === "NAVIGATION" && ownIds.has(h.targetSceneId ?? "")));
    const entry = own.find((s) => s.entry) ?? own[0];
    const key = `room:${room.id}`;
    const floor = hosts.length > 0 ? floorOfScene.get(hosts[0].id)! : (floorFromRoomName(room.name) ?? OTHER);
    floorFor(floor).rooms.push({ key, sceneId: entry.id, roomId: room.id, label: room.name, imageUrl: entry.imageUrl, reachable: hosts.length > 0 });
    for (const host of hosts) {
      edges.push({ from: host.id, to: key, twoWay: own.some((s) => hasLinkTo(s, host.id)) });
    }
  }

  // Cho đường nối ngắn và ít cắt ngang: ảnh nối sang tầng khác (sảnh thang máy...) đứng đầu dải để các
  // đường lên/xuống tầng thẳng hàng ở cột trái; phòng xếp theo thứ tự hành lang có cửa vào nó.
  const crossFloor = new Set<string>();
  for (const e of edges) {
    const fa = floorOfScene.get(e.from);
    const fb = floorOfScene.get(e.to);
    if (fa && fb && fa !== fb) {
      crossFloor.add(e.from);
      crossFloor.add(e.to);
    }
  }
  const hostOf = new Map<string, string>();
  for (const e of edges) if (e.to.startsWith("room:") && !hostOf.has(e.to)) hostOf.set(e.to, e.from);
  for (const f of floors.values()) {
    f.nodes.sort((a, b) => Number(crossFloor.has(b.key)) - Number(crossFloor.has(a.key)));
    const pos = (key: string) => {
      const host = hostOf.get(key);
      const i = host ? f.nodes.findIndex((n) => n.key === host) : -1;
      return i < 0 ? 1e6 : i;
    };
    f.rooms.sort((a, b) => pos(a.key) - pos(b.key));
  }

  return { floors: [...floors.values()].sort((a, b) => rank(a.key) - rank(b.key)), edges };
}
