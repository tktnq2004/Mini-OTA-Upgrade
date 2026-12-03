import { AdminApiError, adminFetch, adminGet } from "@/lib/admin/apiClient";
import { getHotel, getMyAccess } from "@/lib/admin/resources";
import type { Hotel, Room } from "@/lib/admin/types";
import type { PartnerBooking } from "./types";

// Cổng /partner dùng chung proxy /api/admin và phiên đăng nhập với /admin — chỉ khác
// các endpoint "của tôi" theo hotel người gọi.

// Mọi phòng của hotel người gọi — chỉ cần token, backend tự suy ra hotel (403 nếu chưa gán hotel).
export const listMyRooms = () => adminGet<Room[]>("rooms/me");

// Hotel mà owner/staff đang quản lý (kèm rooms), xác định hoàn toàn từ token. Backend không có
// GET /hotels/me -> lấy hotelId từ /auth/me, rồi thông tin từ /hotels/{id} và phòng từ /rooms/me.
export const getMyHotel = async (): Promise<Hotel> => {
  const { hotelId } = await getMyAccess();
  if (!hotelId) throw new AdminApiError("Tài khoản chưa được gán khách sạn", 403, null);
  const [hotel, rooms] = await Promise.all([getHotel(hotelId), listMyRooms()]);
  return { ...hotel, rooms };
};

// Mọi đơn đặt phòng của hotel người gọi, mới đặt nhất trước.
export const listHotelBookings = () => adminGet<PartnerBooking[]>("owner/bookings");

export const cancelBooking = (bookingId: number) =>
  adminFetch<void>(`bookings/${bookingId}/cancel`, { method: "PATCH" });
