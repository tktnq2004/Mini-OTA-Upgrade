"use client";

import { escapeFilterValue } from "@/lib/api/filter";
import { publicGet } from "@/lib/api/public";
import { collectHotelRooms, roomFromDetail, roomTypesFromRooms, type RoomDetailDTO, type RoomWithLegacyFields } from "./roomType";
import type { Amenity, Hotel, Paginated, Review, Room, RoomType, View } from "./types";

export interface ListHotelsParams {
  page?: number;
  size?: number;
  query?: string;
  provinceId?: string | null;
  wardId?: string | null;
}

export function listHotels({ page = 1, size = 20, query, provinceId, wardId }: ListHotelsParams = {}) {
  const clauses: string[] = [];
  if (query?.trim()) clauses.push(`name~'*${escapeFilterValue(query)}*'`);
  if (wardId) clauses.push(`ward.id : '${wardId}'`);
  else if (provinceId) clauses.push(`ward.province.id : '${provinceId}'`);

  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("size", String(size));
  if (clauses.length) params.set("filter", clauses.join(" and "));
  return publicGet<Paginated<Hotel>>(`hotels?${params.toString()}`);
}

export interface NearbyHotelsParams {
  lat: number;
  lng: number;
  radiusKm: number;
  query?: string;
}

// Backend tự lọc theo khoảng cách (ST_Distance_Sphere) và trả về đúng các
// hotel trong bán kính, gần nhất trước — không phân trang.
export function listNearbyHotels({ lat, lng, radiusKm, query }: NearbyHotelsParams) {
  const params = new URLSearchParams();
  params.set("lat", String(lat));
  params.set("lng", String(lng));
  params.set("radiusKm", String(radiusKm));
  if (query?.trim()) params.set("query", query.trim());
  return publicGet<Hotel[]>(`hotels/nearby?${params.toString()}`);
}

// rooms[] của GET /hotels/{id} không còn giá/ảnh -> thay bằng phòng từ GET /hotel/{id}/rooms
// (checkout, wishlist dùng tên/giá/ảnh phòng).
export const getHotel = async (id: number): Promise<Hotel> => {
  const [hotel, rooms] = await Promise.all([
    publicGet<Hotel>(`hotels/${id}`),
    collectHotelRooms(id, (path) => publicGet<Paginated<RoomDetailDTO>>(path)),
  ]);
  return { ...hotel, rooms: rooms ?? [] };
};
// GET /rooms/{id} trả phòng vật lý lồng loại phòng -> đổi sang Room cũ (xem roomFromDetail).
export const getRoom = async (id: number): Promise<Room> => roomFromDetail(await publicGet<RoomDetailDTO>(`rooms/${id}`));
export const listAmenities = () => publicGet<Amenity[]>("amenity");
export const listViews = () => publicGet<View[]>("view");
// Backend chưa có GET /hotels/{id}/room-types -> dựng từ phòng của GET /hotels/{id}.
export const listRoomTypes = async (hotelId: number): Promise<RoomType[]> => {
  const hotel = await getHotel(hotelId);
  return roomTypesFromRooms(hotelId, (hotel.rooms ?? []) as unknown as RoomWithLegacyFields[]);
};
export const listHotelReviews = (hotelId: number) => publicGet<Review[]>(`hotels/${hotelId}/reviews`);
export const listRoomReviews = (roomId: number) => publicGet<Review[]>(`rooms/${roomId}/reviews`);

export { PublicApiError } from "@/lib/api/public";
