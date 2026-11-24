import { describe, expect, it } from "vitest";
import { FLOOR_PITCH, changesFloor, resolveNavKind } from "./navKind";

const hotel = { roomId: null };
const room = (id: number) => ({ roomId: id });

describe("resolveNavKind", () => {
  it("hành lang -> phòng là cửa phòng, dù đặt ở đâu", () => {
    expect(resolveNavKind(hotel, room(1314), -25)).toBe("DOOR");
    expect(resolveNavKind(hotel, room(1314), 0)).toBe("DOOR");
  });

  it("phòng -> hành lang là ra hành lang", () => {
    expect(resolveNavKind(room(1314), hotel, -10)).toBe("EXIT");
  });

  it("trong cùng khu vực: đặt trên sàn là đi bộ", () => {
    expect(resolveNavKind(hotel, hotel, -15)).toBe("WALK");
    expect(resolveNavKind(room(1314), room(1314), FLOOR_PITCH)).toBe("WALK");
  });

  it("trong cùng khu vực: đặt ở cửa / tường (thang máy, cầu thang, ban công) là điểm bấm có nhãn", () => {
    expect(resolveNavKind(hotel, hotel, -3)).toBe("LINK");
    expect(resolveNavKind(room(1314), room(1314), -6)).toBe("LINK");
  });
});

describe("changesFloor", () => {
  it("tên 2 cảnh ghi 2 tầng khác nhau", () => {
    expect(changesFloor("Tầng G – Sảnh lễ tân", "Sảnh thang máy tầng 1", "Lên tầng 1")).toBe(true);
    expect(changesFloor("Hành lang tầng 1 – phòng 101", "Sảnh thang máy tầng 1", "Sảnh thang máy")).toBe(false);
  });

  it("tên cảnh không ghi tầng thì dựa vào nhãn", () => {
    expect(changesFloor("Sảnh", "Hành lang", "Xuống tầng hầm")).toBe(true);
    expect(changesFloor("Phòng khách", "Ban công", "Ban công")).toBe(false);
  });
});
