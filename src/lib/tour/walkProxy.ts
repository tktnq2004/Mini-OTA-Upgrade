// Bước đi kiểu Street View (docs/TOUR_360_NAVIGATION.md mục 2.5): hai panorama được dán lên CÙNG một
// "khối phòng" xấp xỉ (sàn, trần, 2 tường bên, 2 đầu) rồi camera đi thẳng từ chỗ chụp A sang chỗ chụp B
// — sàn trôi dưới chân, tường và cửa lướt qua, ảnh A hoà dần sang ảnh B trên cùng khối đó.
//
// Đơn vị = chiều cao mắt (sàn ở y = −1). Toạ độ theo hệ của ảnh A: A ở gốc, B cách A `distance` theo
// hướng `travelYaw`. Khối phòng dựng theo trục hướng đi: u = hướng đi, w = bên phải (yaw + 90).

import { yawPitchToVector, type Vec3 } from "./geometry";

const RAD = Math.PI / 180;

export interface WalkStep {
  /** Hướng đi (độ, hệ của ảnh A) = yaw của hotspot. */
  travelYaw: number;
  /** Khoảng cách A → B (đơn vị chiều cao mắt). */
  distance: number;
  /** Yaw ảnh B = yaw ảnh A + yawOffset (độ) — 2 ảnh có gốc yaw riêng (heading). */
  yawOffset: number;
}

/** Khối phòng xấp xỉ: khoảng cách tới tường trái/phải, trần (trên mắt), đầu trước (sau B) và đầu sau (sau A). */
export interface WalkBox {
  left: number;
  right: number;
  ceiling: number;
  front: number;
  back: number;
}

/** Dùng khi chưa dò được (ảnh chưa tải xong): phòng vừa phải. */
export const DEFAULT_WALK_BOX: WalkBox = { left: 2.6, right: 2.6, ceiling: 1.3, front: 4, back: 4 };

/** Hotspot đi bộ nằm trên sàn ở góc cúi `pitch` (độ) → khoảng cách tới chỗ đứng mới. */
export function stepDistance(pitch: number): number {
  const down = Math.min(45, Math.max(5, -pitch));
  return 1 / Math.tan(down * RAD);
}

export function makeWalkStep(travelYaw: number, pitch: number, fromHeading?: number, toHeading?: number): WalkStep {
  const yawOffset = fromHeading === undefined || toHeading === undefined ? 0 : fromHeading - toHeading;
  return { travelYaw, distance: stepDistance(pitch), yawOffset };
}

export function walkAxes(travelYaw: number): { u: Vec3; w: Vec3 } {
  return { u: yawPitchToVector(travelYaw, 0), w: yawPitchToVector(travelYaw + 90, 0) };
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function slabT(origin: number, dir: number, lo: number, hi: number): number {
  if (dir > 1e-6) return (hi - origin) / dir;
  if (dir < -1e-6) return (lo - origin) / dir;
  return Infinity;
}

/** Tia từ `cam` theo `dir` chạm khối phòng ở đâu (cùng công thức với shader trong usePanoramaScene). */
export function hitWalkBox(cam: Vec3, dir: Vec3, step: WalkStep, box: WalkBox): Vec3 {
  const { u, w } = walkAxes(step.travelYaw);
  const t = Math.min(
    slabT(cam[1], dir[1], -1, box.ceiling),
    slabT(dot(cam, w), dot(dir, w), -box.left, box.right),
    slabT(dot(cam, u), dot(dir, u), -box.back, step.distance + box.front)
  );
  return [cam[0] + dir[0] * t, cam[1] + dir[1] * t, cam[2] + dir[2] * t];
}

/** Điểm p (hệ A) nhìn từ chỗ đứng B, quy về hệ yaw của ảnh B. */
export function fromB(p: Vec3, step: WalkStep): Vec3 {
  const { u } = walkAxes(step.travelYaw);
  const q: Vec3 = [p[0] - u[0] * step.distance, p[1], p[2] - u[2] * step.distance];
  const a = step.yawOffset * RAD;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [q[0] * c - q[2] * s, q[1], q[0] * s + q[2] * c];
}

/** Màu panorama theo hướng (không cần chuẩn hoá). */
export type PanoSampler = (dir: Vec3) => [number, number, number];

const SIDE = [0.5, 0.65, 0.8, 1, 1.25, 1.6, 2, 2.6, 3.4, 4.5, 6, 8];
const CEILING = [0.4, 0.6, 0.8, 1, 1.3, 1.7, 2.3, 3];
const END = [0.5, 1, 2, 4, 8, 16];

// Hướng lấy mẫu từ điểm giữa 2 chỗ đứng: vòng quanh, từ cúi sâu tới ngẩng.
const FIT_DIRS: Vec3[] = [];
for (let pitch = -55; pitch <= 50; pitch += 11.5) {
  for (let yaw = 0; yaw < 360; yaw += 9) FIT_DIRS.push(yawPitchToVector(yaw, pitch));
}

function mismatch(sampleA: PanoSampler, sampleB: PanoSampler, step: WalkStep, box: WalkBox): number {
  const { u } = walkAxes(step.travelYaw);
  const half = step.distance / 2;
  const cam: Vec3 = [u[0] * half, 0, u[2] * half];
  let sum = 0;
  for (const d of FIT_DIRS) {
    const p = hitWalkBox(cam, d, step, box);
    const a = sampleA(p);
    const b = sampleB(fromB(p, step));
    sum += Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
  }
  return sum / FIT_DIRS.length;
}

/**
 * Dò khối phòng để 2 ảnh chồng khít nhau nhất ở giữa bước (dò lần lượt từng cạnh, 3 vòng).
 * Khối càng khớp, cảnh giữa bước càng ít bóng đôi.
 */
export function fitWalkBox(sampleA: PanoSampler, sampleB: PanoSampler, step: WalkStep, start: WalkBox = DEFAULT_WALK_BOX): WalkBox {
  let box = { ...start };
  let best = mismatch(sampleA, sampleB, step, box);
  const params: [keyof WalkBox, number[]][] = [
    ["left", SIDE],
    ["right", SIDE],
    ["ceiling", CEILING],
    ["front", END],
    ["back", END],
  ];
  for (let round = 0; round < 3; round++) {
    let improved = false;
    for (const [key, grid] of params) {
      for (const value of grid) {
        if (value === box[key]) continue;
        const trial = { ...box, [key]: value };
        const err = mismatch(sampleA, sampleB, step, trial);
        if (err < best - 1e-9) {
          best = err;
          box = trial;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return box;
}
