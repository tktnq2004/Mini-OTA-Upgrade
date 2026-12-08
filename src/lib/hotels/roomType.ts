import type { RoomType } from "@/lib/api/types";

// Sức chứa / chính sách / tiện nghi nằm ở loại phòng (docs/ROOM_TYPE_API.md). Phòng dữ liệu
// cũ chưa gán loại (roomType null) coi như 1 khách, không chính sách, không tiện nghi.
interface WithRoomType {
    roomType: RoomType | null;
}

export const roomCapacity = (room: WithRoomType) => room.roomType?.capacity ?? 1;

export const roomAmenities = (room: WithRoomType) => room.roomType?.amenities ?? [];

// Key dictionary cho 3 chính sách — dùng ở trang quản lý (partner/admin), hiển thị bằng
// roomTypePolicyKeys(type).map((k) => t(k)).
export const roomTypePolicyKeys = (type: Pick<RoomType, "cancellationPolicy" | "allowPets" | "allowSmoking">) => [
    type.cancellationPolicy ? "partner.policy.freeCancel" : "partner.policy.nonRefundable",
    type.allowPets ? "partner.policy.petsAllowed" : "partner.policy.noPets",
    type.allowSmoking ? "partner.policy.smokingAllowed" : "partner.policy.noSmoking",
];
