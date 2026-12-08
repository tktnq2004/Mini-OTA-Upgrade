import { describe, expect, it } from "vitest";
import { formatCompactPrice, formatPrice, formatVnd, parseServerDateTime } from "./format";

const iso = (ms: number) => new Date(ms).toISOString();

describe("parseServerDateTime", () => {
    // vitest.config chạy ở TZ America/New_York — kết quả phải theo giờ VN (+07:00).
    it("đang chạy ở múi giờ khác Việt Nam (không thì các test dưới không chứng minh được gì)", () => {
        expect(new Date("2026-11-15T00:00:00").getTimezoneOffset()).not.toBe(-420);
    });
    it("LocalDateTime không múi giờ = giờ Việt Nam, cắt phần lẻ giây dài", () => {
        expect(iso(parseServerDateTime("2026-11-15T15:53:11.169122"))).toBe("2026-11-15T08:53:11.169Z");
        expect(iso(parseServerDateTime("2026-10-22T00:52:28.0100598"))).toBe("2026-10-21T17:52:28.010Z");
        expect(iso(parseServerDateTime("2026-11-15T15:53:11"))).toBe("2026-11-15T08:53:11.000Z");
    });
    it("chuỗi đã có múi giờ thì giữ nguyên", () => {
        expect(iso(parseServerDateTime("2026-11-15T08:53:11.169Z"))).toBe("2026-11-15T08:53:11.169Z");
        expect(iso(parseServerDateTime("2026-11-15T15:53:11+07:00"))).toBe("2026-11-15T08:53:11.000Z");
    });
    it("rỗng / không hợp lệ -> NaN", () => {
        expect(parseServerDateTime(null)).toBeNaN();
        expect(parseServerDateTime(undefined)).toBeNaN();
        expect(parseServerDateTime("abc")).toBeNaN();
    });
});

describe("formatVnd", () => {
    it("định dạng đầy đủ", () => {
        expect(formatVnd(1_650_000)).toBe("1.650.000 ₫");
    });
});

describe("formatPrice / formatCompactPrice (giá USD, không quy đổi)", () => {
    it("số tròn không lẻ, số có xu đủ 2 số lẻ", () => {
        expect(formatPrice(83)).toBe("$83");
        expect(formatPrice(1234)).toBe("$1,234");
        expect(formatPrice(49.99)).toBe("$49.99");
        expect(formatPrice(12.5)).toBe("$12.50");
    });
    it("rút gọn không biến giá dưới $1.000 thành 0", () => {
        expect(formatCompactPrice(7.31)).toBe("$7");
        expect(formatCompactPrice(83)).toBe("$83");
        expect(formatCompactPrice(999)).toBe("$999");
        expect(formatCompactPrice(1250)).toBe("$1.3k");
    });
});
