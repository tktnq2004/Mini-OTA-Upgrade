import type { RoomType } from "@/lib/api/types";

// Sức chứa / chính sách / tiện nghi nằm ở loại phòng (docs/ROOM_TYPE_API.md). Phòng dữ liệu
// cũ chưa gán loại (roomType null) coi như 1 khách, không chính sách, không tiện nghi.
// Backend chưa chuyển sang mô hình loại phòng vẫn trả capacity/amenities trên chính phòng
// (roomType chỉ có id + tên) -> đọc thêm từ phòng, nếu không mọi phòng thành "1 khách" và
// bị bộ lọc số khách ẩn hết.
interface WithRoomType {
    roomType: Pick<RoomType, "id" | "roomTypeName" | "capacity" | "amenities"> | null;
    capacity?: number;
    amenities?: RoomType["amenities"];
}

export const roomCapacity = (room: WithRoomType) => room.roomType?.capacity ?? room.capacity ?? 1;

export const roomAmenities = (room: WithRoomType) => room.roomType?.amenities ?? room.amenities ?? [];

// Nhãn tiếng Việt cho 3 chính sách — dùng ở trang quản lý (partner/admin).
export const roomTypePolicyLabels = (t: Pick<RoomType, "cancellationPolicy" | "allowPets" | "allowSmoking">) => [
    t.cancellationPolicy ? "Huỷ miễn phí" : "Không hoàn huỷ",
    t.allowPets ? "Cho thú cưng" : "Không thú cưng",
    t.allowSmoking ? "Cho hút thuốc" : "Không hút thuốc",
];

// Phòng như GET /hotels/{id} đang trả: roomType chỉ có { id, roomTypeName }, sức chứa /
// chính sách / tiện nghi nằm trên chính phòng.
export interface RoomWithLegacyFields {
    roomType: Pick<RoomType, "id" | "roomTypeName"> | null;
    capacity?: number;
    allowSmoking?: boolean;
    allowPets?: boolean;
    cancellationPolicy?: boolean;
    amenities?: RoomType["amenities"];
}

// Backend chưa có GET /hotels/{id}/room-types — dựng danh sách loại phòng của hotel từ các
// phòng trong GET /hotels/{id}: mỗi loại 1 lần (theo thứ tự id), thông tin lấy từ phòng
// đầu tiên thuộc loại đó. Hệ quả: loại chưa có phòng nào sẽ không có trong danh sách, và
// hướng nhìn (views) để trống vì response không trả.
export function roomTypesFromRooms(hotelId: number, rooms: RoomWithLegacyFields[]): RoomType[] {
    const byId = new Map<number, RoomType>();
    for (const room of rooms) {
        const type = room.roomType;
        if (!type || byId.has(type.id)) continue;
        byId.set(type.id, {
            id: type.id,
            hotelId,
            roomTypeName: type.roomTypeName,
            capacity: room.capacity ?? 1,
            allowSmoking: room.allowSmoking ?? false,
            allowPets: room.allowPets ?? false,
            cancellationPolicy: room.cancellationPolicy ?? false,
            amenities: room.amenities ?? [],
            views: [],
        });
    }
    return [...byId.values()].sort((a, b) => a.id - b.id);
}
