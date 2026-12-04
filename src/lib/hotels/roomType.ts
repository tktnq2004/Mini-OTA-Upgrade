import type { Amenity, RoomType, View } from "@/lib/api/types";
import type { RoomDiscount } from "@/lib/booking/discount";
import type { Paginated, Room } from "./types";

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

// Phòng vật lý trong GET /hotel/{id}/rooms (ResRoomDetailDTO): giá, ảnh, mô tả, sức chứa,
// chính sách, tiện nghi nằm trong roomType; phòng chỉ có số phòng, tầng, trạng thái, hướng nhìn.
export interface RoomDetailDTO {
    id: number;
    roomNumber: string;
    floor: number | null;
    status: "AVAILABLE" | "MAINTENANCE";
    roomType: {
        id: number;
        name: string;
        price: number;
        capacity: number;
        allowSmoking: boolean;
        allowPets: boolean;
        cancellationPolicy: boolean;
        description: string | null;
        thumbnail: string | null;
        images: string[];
        amenities: Amenity[];
    };
    views: View[];
    discounts?: RoomDiscount[];
    // Chỉ có ở GET /rooms/{id}: cửa sổ đặt phòng và các khoảng đã có booking.
    minDate?: string | null;
    maxDate?: string | null;
    unavailableRanges?: { startDate: string; endDate: string }[] | null;
}

// Đổi sang Room kiểu cũ mà trang khách sạn / thẻ phòng / đặt phòng đang dùng, để không phải
// viết lại các component đó: giá, ảnh, mô tả lấy từ loại phòng; hướng nhìn lấy từ chính phòng.
// hotelId chỉ để điền roomType.hotelId (response không có) — không biết thì để 0, không ai đọc.
export function roomFromDetail(dto: RoomDetailDTO, hotelId = 0): Room {
    const t = dto.roomType;
    return {
        id: dto.id,
        name: `Phòng ${dto.roomNumber}`,
        price: t.price,
        thumbnail: t.thumbnail ?? t.images[0] ?? "",
        description: t.description ?? "",
        roomType: {
            id: t.id,
            hotelId,
            roomTypeName: t.name,
            capacity: t.capacity,
            allowSmoking: t.allowSmoking,
            allowPets: t.allowPets,
            cancellationPolicy: t.cancellationPolicy,
            amenities: t.amenities,
            views: dto.views,
        },
        images: t.images.map((image, i) => ({ id: i, image })),
        discounts: dto.discounts ?? [],
        minDate: dto.minDate ?? undefined,
        maxDate: dto.maxDate ?? undefined,
        unavailableRanges: dto.unavailableRanges ?? undefined,
    };
}

// Đọc hết mọi trang GET /hotel/{id}/rooms (page bắt đầu từ 1, size tối đa 100) rồi đổi sang Room.
// Phòng đang bảo trì không nhận đặt -> bỏ khỏi danh sách cho khách. getPage trả null = hotel không có.
const ROOMS_PAGE_SIZE = 100;
export async function collectHotelRooms(
    hotelId: number,
    getPage: (path: string) => Promise<Paginated<RoomDetailDTO> | null>,
): Promise<Room[] | null> {
    const rooms: Room[] = [];
    for (let page = 1; ; page++) {
        const data = await getPage(`hotel/${hotelId}/rooms?page=${page}&size=${ROOMS_PAGE_SIZE}&sort=id,asc`);
        if (!data) return page === 1 ? null : rooms;
        for (const dto of data.result) if (dto.status !== "MAINTENANCE") rooms.push(roomFromDetail(dto, hotelId));
        if (page >= data.meta.totalPages || data.result.length === 0) return rooms;
    }
}
