import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getHotelRoomsServer, getHotelServer, getRoomServer } from "@/lib/hotels/server";
import { getRoomThumbnailServer, getRoomThumbnailsByIds } from "@/lib/media/server";
import { getTourServer } from "@/lib/tour/server";
import RoomDetailView from "./RoomDetailView";

interface RoomPageProps {
    params: Promise<{ id: string; roomId: string }>;
}

export async function generateMetadata({ params }: RoomPageProps): Promise<Metadata> {
    const { id, roomId } = await params;
    const [hotel, room] = await Promise.all([getHotelServer(Number(id)), getRoomServer(Number(roomId), Number(id))]);
    return {
        title: hotel && room ? `${room.name} — ${hotel.name}` : "Không tìm thấy phòng",
    };
}

export default async function RoomPage({ params }: RoomPageProps) {
    const { id, roomId } = await params;
    // Gọi song song — Room không mang theo hotelId (JsonIgnore ở backend)
    // nên phải tự lấy hotel riêng từ route param, không suy ra được từ room.
    const [hotelData, room, rooms] = await Promise.all([
        getHotelServer(Number(id)),
        getRoomServer(Number(roomId), Number(id)),
        getHotelRoomsServer(Number(id)),
    ]);

    if (!hotelData || !room) {
        notFound();
    }
    // "Phòng khác" cần giá/ảnh -> lấy từ GET /hotel/{id}/rooms thay vì rooms[] của /hotels/{id}.
    const hotel = { ...hotelData, rooms: rooms ?? [] };

    // Ảnh thật (admin upload qua R2) ưu tiên hơn room.thumbnail/images cũ —
    // rỗng thì RoomDetailView tự rơi về gallery cũ.
    const otherRoomIds = (hotel.rooms ?? []).filter((r) => r.id !== room.id).map((r) => r.id);
    const [thumbnail, tour, otherRoomThumbnails] = await Promise.all([
        getRoomThumbnailServer(room.id),
        getTourServer(hotel.id, room.id),
        getRoomThumbnailsByIds(otherRoomIds),
    ]);

    return (
        <Suspense fallback={<div style={{ minHeight: "100vh", background: "var(--color-bg)" }} />}>
            <RoomDetailView
                hotel={hotel}
                room={room}
                thumbnail={thumbnail}
                tour={tour}
                roomThumbnails={otherRoomThumbnails}
            />
        </Suspense>
    );
}
