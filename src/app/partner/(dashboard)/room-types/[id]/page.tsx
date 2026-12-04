"use client";

import { use } from "react";
import Link from "next/link";
import controls from "@/styles/controls.module.css";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { useRoomCatalog } from "../../../_lib/useRoomCatalog";
import { useRoomTypes } from "../../../_lib/useRoomTypes";
import styles from "../../../partner.module.css";
import RoomTypeForm from "../_components/RoomTypeForm";

export default function PartnerRoomTypePage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const typeId = Number(id);
    const { hasPermission } = useAdminAccess();
    const { amenities } = useRoomCatalog();
    const { roomTypes, error, reload } = useRoomTypes();

    if (error) return <p className={controls.error}>{error}</p>;
    if (!roomTypes) return <p className={styles.empty}>Đang tải...</p>;

    // Chỉ tra trong loại phòng của hotel mình — id của hotel khác coi như không có.
    const roomType = roomTypes.find((t) => t.id === typeId);
    if (!roomType) {
        return (
            <div className={styles.empty}>
                <p>Không tìm thấy loại phòng này trong khách sạn của bạn.</p>
                <Link href="/partner/room-types" className={styles.link}>
                    Về danh sách loại phòng
                </Link>
            </div>
        );
    }

    return (
        <RoomTypeForm
            key={roomType.id}
            roomType={roomType}
            amenities={amenities}
            onSaved={reload}
            canEdit={hasPermission("ROOM_TYPE_UPDATE")}
            canDelete={hasPermission("ROOM_TYPE_DELETE")}
        />
    );
}
