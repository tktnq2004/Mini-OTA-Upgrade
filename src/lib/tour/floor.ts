import { normalizeYaw, yawPitchToVector, type Vec3 } from "./geometry";

// Hình vẽ nằm trên mặt sàn của ảnh 360° (kiểu Street View). Đơn vị: mắt người xem cao 1 so với sàn,
// sàn là mặt y = -1. Hình phẳng mô tả bằng (u, v): u hướng tới trước theo `headingYaw`, v sang phải.

const RAD = Math.PI / 180;

/** Chevron chỉ tới trước (u > 0), rộng 1, tay mảnh, góc mở rộng như Street View. */
export const CHEVRON: [number, number][] = [
  [-0.22, -0.5],
  [0.36, 0],
  [-0.22, 0.5],
  [-0.4, 0.36],
  [0.03, 0],
  [-0.4, -0.36],
];

/** Đường tròn bán kính 0.5 (đường kính 1), `n` điểm. */
export function circle(n = 32): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * 2 * Math.PI;
    return [0.5 * Math.cos(a), 0.5 * Math.sin(a)];
  });
}

/**
 * Đặt hình phẳng lên sàn: tâm ở hướng `centerYaw`, cách chân người xem `distance` (theo phương ngang),
 * phóng `size` lần, trục u quay theo `headingYaw`. Trả về các điểm 3D (yaw tăng về phía +Z, cùng quy
 * ước với viewer: yaw + 90 là bên phải màn hình).
 */
export function onFloor(
  shape: [number, number][],
  centerYaw: number,
  distance: number,
  headingYaw: number,
  size: number
): Vec3[] {
  const cx = distance * Math.cos(centerYaw * RAD);
  const cz = distance * Math.sin(centerYaw * RAD);
  const fx = Math.cos(headingYaw * RAD);
  const fz = Math.sin(headingYaw * RAD);
  // bên phải = yaw + 90
  const rx = -fz;
  const rz = fx;
  return shape.map(([u, v]) => [cx + size * (u * fx + v * rx), -1, cz + size * (u * fz + v * rz)]);
}

/** Khoảng cách ngang tới điểm trên sàn mà tia nhìn xuống góc `pitch` (độ, âm) chạm vào. */
export function floorDistance(pitch: number): number {
  return 1 / Math.tan(Math.max(1, -pitch) * RAD);
}

export interface Camera {
  lon: number;
  lat: number;
  fov: number;
  width: number;
  height: number;
}

/** Chiếu điểm 3D lên màn hình theo camera pinhole của viewer; null nếu điểm ở sau camera. */
export function projectPoint(p: Vec3, cam: Camera): [number, number] | null {
  const f = yawPitchToVector(cam.lon, cam.lat);
  const rl = Math.hypot(f[2], f[0]);
  const r: Vec3 = [-f[2] / rl, 0, f[0] / rl];
  const u: Vec3 = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const z = p[0] * f[0] + p[1] * f[1] + p[2] * f[2];
  if (z <= 0.05 * Math.hypot(...p)) return null;
  const t = Math.tan((cam.fov * RAD) / 2);
  const a = cam.width / cam.height;
  const x = (p[0] * r[0] + p[1] * r[1] + p[2] * r[2]) / (z * t * a);
  const y = (p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) / (z * t);
  return [((x + 1) / 2) * cam.width, ((1 - y) / 2) * cam.height];
}

/** Chiếu cả hình; null nếu có điểm ở sau camera. */
export function projectShape(points: Vec3[], cam: Camera): [number, number][] | null {
  const out: [number, number][] = [];
  for (const p of points) {
    const s = projectPoint(p, cam);
    if (!s) return null;
    out.push(s);
  }
  return out;
}

/** Đẩy các góc quá sát nhau ra cho đủ `min` độ (giữ thứ tự), để chevron không chồng lên nhau. */
export function spreadAngles(angles: number[], min: number): number[] {
  const order = angles.map((a, i) => ({ a: normalizeYaw(a), i })).sort((x, y) => x.a - y.a);
  for (let pass = 0; pass < 4; pass++) {
    for (let k = 1; k < order.length; k++) {
      const gap = order[k].a - order[k - 1].a;
      if (gap < min) {
        const push = (min - gap) / 2;
        order[k - 1].a -= push;
        order[k].a += push;
      }
    }
  }
  const out = new Array<number>(angles.length);
  for (const o of order) out[o.i] = o.a;
  return out;
}
