import { describe, expect, it } from "vitest";
import { CHEVRON, floorDistance, onFloor, projectPoint, spreadAngles } from "./floor";
import { pickToYawPitch, yawPitchToVector } from "./geometry";

const cam = { lon: 30, lat: -20, fov: 75, width: 1400, height: 860 };

describe("floor", () => {
  it("chiếu điểm khớp ngược với phép chọn điểm của viewer", () => {
    const hit = pickToYawPitch({ ...cam, x: 400, y: 600 });
    const [x, y] = projectPoint(yawPitchToVector(hit.yaw, hit.pitch), cam)!;
    expect(x).toBeCloseTo(400, 3);
    expect(y).toBeCloseTo(600, 3);
  });

  it("điểm sau lưng camera không chiếu được", () => {
    expect(projectPoint(yawPitchToVector(cam.lon + 180, 0), cam)).toBeNull();
  });

  it("chevron đặt trên sàn: nằm ở y = -1, mũi chỉ theo hướng heading", () => {
    const pts = onFloor(CHEVRON, 0, 2, 0, 1);
    expect(pts.every((p) => p[1] === -1)).toBe(true);
    const tip = pts[1];
    expect(tip[0]).toBeCloseTo(2 + CHEVRON[1][0]); // tâm cách 2, mũi ra xa thêm theo hướng yaw 0 (+X)
    expect(tip[2]).toBeCloseTo(0);
  });

  it("vòng trên sàn trôi xuống khỏi màn hình khi ngẩng lên", () => {
    const at = (lat: number) => projectPoint(onFloor([[0, 0]], 0, 1.7, 0, 1)[0], { ...cam, lon: 0, lat });
    expect(at(0)![1]).toBeLessThan(860);
    expect(at(40)![1]).toBeGreaterThan(860);
  });

  it("khoảng cách tới sàn theo góc cúi", () => {
    expect(floorDistance(-45)).toBeCloseTo(1);
  });

  it("tách các hướng quá sát nhau", () => {
    const [a, b, c] = spreadAngles([10, 14, 120], 24);
    expect(b - a).toBeGreaterThanOrEqual(23.9);
    expect(c).toBe(120);
  });
});
