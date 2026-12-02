import { describe, expect, it } from "vitest";
import type { RoomType } from "@/lib/api/types";
import { roomAmenities, roomCapacity, roomTypePolicyLabels, roomTypesFromRooms } from "./roomType";

const deluxe: RoomType = {
    id: 41,
    hotelId: 3,
    roomTypeName: "Deluxe",
    capacity: 3,
    allowSmoking: false,
    allowPets: true,
    cancellationPolicy: true,
    amenities: [{ id: 1, name: "Wi-Fi", icon: "wifi" }],
    views: [],
};

describe("roomCapacity / roomAmenities", () => {
    it("đọc từ loại phòng", () => {
        expect(roomCapacity({ roomType: deluxe })).toBe(3);
        expect(roomAmenities({ roomType: deluxe }).map((a) => a.name)).toEqual(["Wi-Fi"]);
    });

    it("phòng chưa gán loại: 1 khách, không tiện nghi", () => {
        expect(roomCapacity({ roomType: null })).toBe(1);
        expect(roomAmenities({ roomType: null })).toEqual([]);
    });
});

describe("backend còn để capacity/amenities trên phòng", () => {
    const legacyType = { id: 3, roomTypeName: "Deluxe" } as RoomType;
    const wifi = { id: 1, name: "Wi-Fi", icon: "wifi" };

    it("đọc từ phòng khi loại phòng không có", () => {
        expect(roomCapacity({ roomType: legacyType, capacity: 2 })).toBe(2);
        expect(roomAmenities({ roomType: legacyType, amenities: [wifi] })).toEqual([wifi]);
    });

    it("loại phòng vẫn được ưu tiên", () => {
        expect(roomCapacity({ roomType: deluxe, capacity: 9 })).toBe(3);
    });
});

describe("roomTypePolicyLabels", () => {
    it("theo đúng thứ tự huỷ / thú cưng / hút thuốc", () => {
        expect(roomTypePolicyLabels(deluxe)).toEqual(["Huỷ miễn phí", "Cho thú cưng", "Không hút thuốc"]);
    });
});

describe("roomTypesFromRooms (dựng từ GET /hotels/{id})", () => {
    const wifi = { id: 1, name: "Wi-Fi", icon: "wifi" };
    const rooms = [
        {
            roomType: { id: 3, roomTypeName: "Deluxe" },
            capacity: 2,
            allowPets: false,
            allowSmoking: false,
            cancellationPolicy: true,
            amenities: [wifi],
        },
        { roomType: { id: 1, roomTypeName: "Standard" }, capacity: 4 },
        { roomType: { id: 3, roomTypeName: "Deluxe" }, capacity: 9 },
        { roomType: null, capacity: 5 },
    ];

    it("mỗi loại 1 lần, xếp theo id, bỏ phòng chưa gán loại", () => {
        expect(roomTypesFromRooms(7, rooms).map((t) => [t.id, t.roomTypeName])).toEqual([
            [1, "Standard"],
            [3, "Deluxe"],
        ]);
    });

    it("thông tin lấy từ phòng đầu tiên của loại, thiếu thì mặc định", () => {
        const [standard, deluxeType] = roomTypesFromRooms(7, rooms);
        expect(deluxeType).toEqual({
            id: 3,
            hotelId: 7,
            roomTypeName: "Deluxe",
            capacity: 2,
            allowSmoking: false,
            allowPets: false,
            cancellationPolicy: true,
            amenities: [wifi],
            views: [],
        });
        expect(standard).toMatchObject({ capacity: 4, allowPets: false, cancellationPolicy: false, amenities: [] });
    });

    it("hotel không có phòng -> rỗng", () => expect(roomTypesFromRooms(7, [])).toEqual([]));
});
