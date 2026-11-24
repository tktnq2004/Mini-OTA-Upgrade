import { describe, expect, it } from "vitest";
import { yawPitchToVector, type Vec3 } from "./geometry";
import { fitWalkBox, fromB, hitWalkBox, makeWalkStep, stepDistance, walkAxes, type WalkBox } from "./walkProxy";

const close = (a: Vec3, b: Vec3) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6));

describe("stepDistance", () => {
  it("hotspot ở góc cúi 45° thì cách 1 chiều cao mắt", () => {
    expect(stepDistance(-45)).toBeCloseTo(1, 6);
  });
  it("chặn góc quá nông/quá sâu", () => {
    expect(stepDistance(-1)).toBeCloseTo(stepDistance(-5), 6);
    expect(stepDistance(-80)).toBeCloseTo(1, 6);
  });
});

describe("hitWalkBox / fromB", () => {
  const step = makeWalkStep(0, -45, 180, 180);
  const box: WalkBox = { left: 1, right: 2, ceiling: 1, front: 3, back: 3 };

  it("nhìn thẳng xuống chạm sàn ngay dưới chân", () => {
    close(hitWalkBox([0, 0, 0], [0, -1, 0], step, box), [0, -1, 0]);
  });
  it("nhìn sang phải (yaw +90) chạm tường phải", () => {
    close(hitWalkBox([0, 0, 0], yawPitchToVector(90, 0), step, box), [0, 0, 2]);
  });
  it("điểm ngay dưới chân B, nhìn từ B, là hướng thẳng xuống", () => {
    const { u } = walkAxes(0);
    close(fromB([u[0] * step.distance, -1, u[2] * step.distance], step), [0, -1, 0]);
  });
  it("quy đổi yaw sang hệ ảnh B theo heading", () => {
    const s = makeWalkStep(0, -45, 100, 40); // ảnh B lệch +60°
    const p = fromB([s.distance + 1, 0, 0], s);
    expect((Math.atan2(p[2], p[0]) * 180) / Math.PI).toBeCloseTo(60, 6);
  });
});

describe("fitWalkBox", () => {
  it("tìm lại đúng khối phòng của một hành lang giả lập", () => {
    const truth: WalkBox = { left: 0.8, right: 1.25, ceiling: 1, front: 8, back: 2 };
    const step = makeWalkStep(30, -13.5, 200, 175);
    const { u } = walkAxes(step.travelYaw);
    const b: Vec3 = [u[0] * step.distance, 0, u[2] * step.distance];
    // Thế giới giả: màu đổi theo vị trí, đủ khác nhau để sai khối là lệch màu.
    const color = (p: Vec3): [number, number, number] => [
      Math.sin(p[0] * 2.1) + Math.cos(p[2] * 1.7),
      Math.sin(p[1] * 3.3 + p[2]),
      Math.cos(p[0] * 0.9 - p[1] * 2.2),
    ];
    const sampleA = (d: Vec3) => color(hitWalkBox([0, 0, 0], d, step, truth));
    // Hướng trong hệ ảnh B -> xoay ngược về hệ A rồi bắn tia từ chỗ đứng B.
    const back = (-step.yawOffset * Math.PI) / 180;
    const sampleB = (d: Vec3) => {
      const dirA: Vec3 = [d[0] * Math.cos(back) - d[2] * Math.sin(back), d[1], d[0] * Math.sin(back) + d[2] * Math.cos(back)];
      return color(hitWalkBox(b, dirA, step, truth));
    };
    expect(fitWalkBox(sampleA, sampleB, step)).toEqual(truth);
  });
});
