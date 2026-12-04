"use client";

import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { useRoomCatalog } from "../../../_lib/useRoomCatalog";
import { useRoomTypes } from "../../../_lib/useRoomTypes";
import styles from "../../../partner.module.css";
import RoomTypeForm from "../_components/RoomTypeForm";

export default function PartnerNewRoomTypePage() {
    const { hasPermission } = useAdminAccess();
    const { amenities } = useRoomCatalog();
    const { reload } = useRoomTypes();

    if (!hasPermission("ROOM_TYPE_CREATE")) return <p className={styles.empty}>Bạn không có quyền thêm loại phòng.</p>;

    return (
        <RoomTypeForm
            roomType={null}
            amenities={amenities}
            onSaved={reload}
            canEdit
            canDelete={false}
        />
    );
}
