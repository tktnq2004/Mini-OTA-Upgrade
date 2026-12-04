import { AdminApiError, adminFetch, adminGet, managerDelete, managerGet, managerPost, managerPut } from "@/lib/admin/apiClient";
import { getHotel, getMyAccess } from "@/lib/admin/resources";
import type { Amenity, Hotel, ManagerRoom, ManagerRoomInput, ManagerRoomType, ManagerRoomTypeInput } from "@/lib/admin/types";
import type { PartnerBooking } from "./types";

// Cổng /partner dùng chung proxy /api/admin và phiên đăng nhập với /admin — chỉ khác
// các endpoint "của tôi" theo hotel người gọi.

// Hotel của cổng partner — rooms luôn có (lấy từ /rooms/me).
export type PartnerHotel = Hotel & { rooms: ManagerRoom[] };

// ---- Phòng vật lý của hotel người gọi ----
// Hotel lấy từ token: phòng/loại của hotel khác -> 404. Trùng số phòng -> 409.
// Danh sách: GET /api/v1/rooms/me (chỉ cần token, 403 nếu chưa gán hotel). Thêm/sửa/xoá: /api/manager/rooms.
export const listMyRooms = () => adminGet<ManagerRoom[]>("rooms/me");
export const createMyRoom = (input: ManagerRoomInput) => managerPost<ManagerRoom>("rooms", input);
export const updateMyRoom = (id: number, input: ManagerRoomInput) => managerPut<ManagerRoom>(`rooms/${id}`, input);
// 409: còn đơn đặt (sắp tới hoặc lịch sử — chuyển sang MAINTENANCE thay vì xoá), hoặc panorama
// đang được hotspot ngoài phòng trỏ tới (gọi lại với cascade = true để gỡ luôn các hotspot đó).
export const deleteMyRoom = (id: number, cascade = false) =>
  managerDelete<void>(`rooms/${id}${cascade ? "?cascade=true" : ""}`);

// Hotel mà owner/staff đang quản lý (kèm rooms), xác định hoàn toàn từ token. Backend không có
// GET /hotels/me -> lấy hotelId từ /auth/me, rồi thông tin từ /hotels/{id} và phòng từ /rooms/me.
export const getMyHotel = async (): Promise<PartnerHotel> => {
  const { hotelId } = await getMyAccess();
  if (!hotelId) throw new AdminApiError("Tài khoản chưa được gán khách sạn", 403, null);
  const [hotel, rooms] = await Promise.all([getHotel(hotelId), listMyRooms()]);
  return { ...hotel, rooms };
};

// Mọi đơn đặt phòng của hotel người gọi, mới đặt nhất trước.
export const listHotelBookings = () => adminGet<PartnerBooking[]>("owner/bookings");

export const cancelBooking = (bookingId: number) =>
  adminFetch<void>(`bookings/${bookingId}/cancel`, { method: "PATCH" });

// ---- Loại phòng của hotel người gọi (/api/manager/room-types) ----
// Hotel lấy từ token: loại của hotel khác -> 404, tài khoản không thuộc hotel nào -> 403.
// Trùng tên trong hotel -> 409; xoá loại còn phòng/đơn đặt -> 409.
export const listMyRoomTypes = () => managerGet<ManagerRoomType[]>("room-types");
export const getMyRoomType = (id: number) => managerGet<ManagerRoomType>(`room-types/${id}`);
export const createMyRoomType = (input: ManagerRoomTypeInput) => managerPost<ManagerRoomType>("room-types", input);
export const updateMyRoomType = (id: number, input: ManagerRoomTypeInput) =>
  managerPut<ManagerRoomType>(`room-types/${id}`, input);
export const deleteMyRoomType = (id: number) => managerDelete<void>(`room-types/${id}`);

// Tiện nghi gán được cho loại phòng: chỉ scope ROOM (scope HOTEL là của cả khách sạn).
export const listRoomAmenities = () => adminGet<Amenity[]>("amenity?scope=ROOM");

// ---- Tiện nghi chung của hotel người gọi (scope HOTEL) ----
export const listHotelScopeAmenities = () => adminGet<Amenity[]>("amenity?scope=HOTEL");
// Thay TOÀN BỘ danh sách ([] = bỏ hết); id không tồn tại / sai scope -> 400. Trả danh sách mới.
export const updateMyHotelAmenities = (amenityIds: number[]) =>
  managerPut<Amenity[]>("hotel/amenities", { amenityIds });

// ---- Thêm nhiều phòng 1 lần (cùng loại, cùng tầng) ----
// Tất cả hoặc không: 1 số phòng đã có -> 409, error liệt kê từng số trùng, không lưu gì.
export interface BulkRoomInput {
  roomTypeId: number;
  floor: number | null;
  roomNumbers: string[];
  viewIds: number[];
}
export const createMyRoomsBulk = (input: BulkRoomInput) => managerPost<ManagerRoom[]>("rooms/bulk", input);
