"use client";

import Link from "next/link";
import controls from "@/styles/controls.module.css";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { roomTypePolicyKeys } from "@/lib/hotels/roomType";
import { usePartnerHotel } from "../../_components/PartnerHotelProvider";
import { useRoomTypes } from "../../_lib/useRoomTypes";
import styles from "../../partner.module.css";

// Số tiện nghi hiện tên trong bảng; phần còn lại gộp thành "+N".
const AMENITIES_SHOWN = 3;

// Loại phòng của khách sạn — sức chứa, chính sách, tiện nghi, hướng nhìn đặt ở đây và áp
// cho mọi phòng thuộc loại. Sửa/thêm ở trang riêng (/partner/room-types/{id}, /new).
export default function PartnerRoomTypesPage() {
    const { hasPermission } = useAdminAccess();
    const { t } = useLanguage();
    const { hotel, error: hotelError } = usePartnerHotel();
    const { roomTypes, error } = useRoomTypes(hotel?.id);

    const canCreate = hasPermission("ROOM_TYPE_CREATE");
    const canUpdate = hasPermission("ROOM_TYPE_UPDATE");
    const roomCount = (typeId: number) => (hotel?.rooms ?? []).filter((r) => r.roomType?.id === typeId).length;
    const loadError = hotelError || error;

    return (
        <div>
            <header className={styles.header}>
                <div>
                    <h1 className={styles.title}>{t("partner.nav.roomTypes")}</h1>
                    <p className={styles.subtitle}>
                        {roomTypes ? t("partner.roomTypes.count", { count: roomTypes.length }) : "…"}{" "}
                        {t("partner.roomTypes.subtitle")}
                    </p>
                </div>
                {canCreate && (
                    <Link href="/partner/room-types/new" className={controls.button}>
                        {t("partner.roomTypes.add")}
                    </Link>
                )}
            </header>

            {loadError && <p className={controls.error}>{t(loadError)}</p>}

            <section className={styles.cardFlush}>
                {!roomTypes || roomTypes.length === 0 ? (
                    <p className={styles.empty}>
                        {!roomTypes ? (loadError ? "" : t("common.loading")) : t("partner.roomTypes.empty")}
                    </p>
                ) : (
                    <div className={styles.tableWrap}>
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>{t("partner.nav.roomTypes")}</th>
                                    <th>{t("partner.room.capacity")}</th>
                                    <th>{t("partner.room.policies")}</th>
                                    <th>{t("partner.col.amenities")}</th>
                                    <th className={styles.num}>{t("partner.col.roomCount")}</th>
                                    <th aria-label={t("partner.col.actions")} />
                                </tr>
                            </thead>
                            <tbody>
                                {roomTypes.map((rt) => {
                                    const extra = rt.amenities.length - AMENITIES_SHOWN;
                                    return (
                                        <tr key={rt.id}>
                                            <td>
                                                <Link href={`/partner/room-types/${rt.id}`} className={styles.cellMain}>
                                                    {rt.roomTypeName}
                                                </Link>
                                                {rt.views.length > 0 && (
                                                    <span className={styles.cellSub}>{rt.views.map((v) => v.name).join(", ")}</span>
                                                )}
                                            </td>
                                            <td>{t("room.maxGuests", { count: rt.capacity })}</td>
                                            <td className={styles.muted}>{roomTypePolicyKeys(rt).map((k) => t(k)).join(" · ")}</td>
                                            <td className={styles.muted}>
                                                {rt.amenities.length === 0
                                                    ? "—"
                                                    : rt.amenities
                                                          .slice(0, AMENITIES_SHOWN)
                                                          .map((a) => a.name)
                                                          .join(", ") + (extra > 0 ? ` +${extra}` : "")}
                                            </td>
                                            <td className={styles.num}>{roomCount(rt.id)}</td>
                                            <td>
                                                <Link href={`/partner/room-types/${rt.id}`} className={styles.link}>
                                                    {canUpdate ? t("common.edit") : t("common.view")}
                                                </Link>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </div>
    );
}
