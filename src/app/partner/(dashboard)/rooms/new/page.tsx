"use client";

import controls from "@/styles/controls.module.css";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { usePartnerHotel } from "../../../_components/PartnerHotelProvider";
import { useRoomTypes } from "../../../_lib/useRoomTypes";
import styles from "../../../partner.module.css";
import RoomForm from "../_components/RoomForm";

export default function PartnerNewRoomPage() {
    const { hasPermission } = useAdminAccess();
    const { t } = useLanguage();
    const { hotel, error } = usePartnerHotel();
    const { roomTypes } = useRoomTypes(hotel?.id);

    if (error) return <p className={controls.error}>{t(error)}</p>;
    if (!hotel) return <p className={styles.empty}>{t("common.loading")}</p>;
    if (!hasPermission("ROOM_CREATE")) return <p className={styles.empty}>{t("partner.room.noCreatePermission")}</p>;

    return (
        <RoomForm
            hotelId={hotel.id}
            room={null}
            roomTypes={roomTypes}
            discounts={[]}
            canEdit
            canDelete={false}
        />
    );
}
