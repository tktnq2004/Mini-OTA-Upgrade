"use client";

import { useState } from "react";
import Link from "next/link";
import controls from "@/styles/controls.module.css";
import DiscountTag from "@/components/DiscountTag/DiscountTag";
import ImageWithFallback from "@/components/ImageWithFallback/ImageWithFallback";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import type { Room } from "@/lib/admin/types";
import { formatPrice } from "@/lib/format";
import { roomAmenities, roomCapacity } from "@/lib/hotels/roomType";
import { discountsForRoom } from "@/lib/partner/roomDiscounts";
import { todayIso } from "@/lib/searchFilters";
import { usePartnerHotel } from "../../_components/PartnerHotelProvider";
import { useHotelDiscounts } from "../../_lib/useHotelDiscounts";
import styles from "../../partner.module.css";
import page from "./rooms.module.css";

type Filter = "all" | "noPhoto" | "discounted";
// Số tiện nghi hiện tên trong bảng; phần còn lại gộp thành "+N".
const AMENITIES_SHOWN = 3;

// Danh sách phòng dùng hết bề ngang — sửa/thêm phòng ở trang riêng (/partner/rooms/{id}, /new).
export default function PartnerRoomsPage() {
    const { hasPermission } = useAdminAccess();
    const { t } = useLanguage();
    const { hotel, error } = usePartnerHotel();
    const { discounts, canRead: canSeeDiscounts } = useHotelDiscounts();
    const [today] = useState(todayIso);
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState<Filter>("all");

    const canCreate = hasPermission("ROOM_CREATE");
    const canUpdate = hasPermission("ROOM_UPDATE_OWN");

    const allRooms = hotel?.rooms ?? [];
    const roomDiscounts = (room: Room) => discountsForRoom(discounts, room.id, today);
    const matchesFilter = (room: Room) =>
        filter === "noPhoto" ? !room.thumbnail : filter === "discounted" ? roomDiscounts(room).length > 0 : true;
    const rooms = allRooms.filter(
        (r) => matchesFilter(r) && r.name.toLowerCase().includes(query.trim().toLowerCase())
    );

    const filters: { key: Filter; label: string; count: number }[] = [
        { key: "all", label: t("partner.rooms.filterAll"), count: allRooms.length },
        { key: "noPhoto", label: t("partner.rooms.filterNoPhoto"), count: allRooms.filter((r) => !r.thumbnail).length },
        ...(canSeeDiscounts
            ? [
                  {
                      key: "discounted" as const,
                      label: t("partner.rooms.filterDiscounted"),
                      count: allRooms.filter((r) => roomDiscounts(r).length > 0).length,
                  },
              ]
            : []),
    ];

    return (
        <div>
            <header className={styles.header}>
                <div>
                    <h1 className={styles.title}>{t("partner.nav.rooms")}</h1>
                    <p className={styles.subtitle}>
                        {hotel ? t("partner.rooms.count", { count: allRooms.length }) : "…"}{" "}
                        {canUpdate ? t("partner.rooms.hintEdit") : t("partner.rooms.hintView")}
                    </p>
                </div>
                {canCreate && (
                    <Link href="/partner/rooms/new" className={controls.button}>
                        {t("partner.rooms.add")}
                    </Link>
                )}
            </header>

            <div className={styles.toolbar}>
                <input
                    type="search"
                    className={`${controls.input} ${styles.compactInput}`}
                    placeholder={t("partner.rooms.searchPlaceholder")}
                    aria-label={t("partner.rooms.searchAria")}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                />
                <div className={styles.tabs} role="tablist" aria-label={t("partner.rooms.filterAria")}>
                    {filters.map((f) => (
                        <button
                            key={f.key}
                            type="button"
                            role="tab"
                            aria-selected={filter === f.key}
                            className={filter === f.key ? styles.tabActive : styles.tab}
                            onClick={() => setFilter(f.key)}
                        >
                            {f.label} · {f.count}
                        </button>
                    ))}
                </div>
            </div>

            {error && <p className={controls.error}>{t(error)}</p>}

            <section className={styles.cardFlush}>
                {rooms.length === 0 ? (
                    <p className={styles.empty}>
                        {!hotel && !error
                            ? t("common.loading")
                            : allRooms.length === 0
                              ? t("partner.rooms.empty")
                              : t("partner.rooms.noMatch")}
                    </p>
                ) : (
                    <div className={styles.tableWrap}>
                        <table className={`${styles.table} ${page.table}`}>
                            <thead>
                                <tr>
                                    <th>{t("partner.col.room")}</th>
                                    <th className={styles.num}>{t("partner.col.pricePerNight")}</th>
                                    <th>{t("partner.nav.roomTypes")}</th>
                                    <th>{t("partner.col.amenities")}</th>
                                    <th>{t("partner.col.photo")}</th>
                                    {canSeeDiscounts && <th>{t("partner.nav.discounts")}</th>}
                                    <th aria-label={t("partner.col.actions")} />
                                </tr>
                            </thead>
                            <tbody>
                                {rooms.map((room) => {
                                    const amenities = roomAmenities(room);
                                    const extra = amenities.length - AMENITIES_SHOWN;
                                    const active = roomDiscounts(room);
                                    return (
                                        <tr key={room.id}>
                                            <td>
                                                <Link href={`/partner/rooms/${room.id}`} className={page.roomCell}>
                                                    {room.thumbnail ? (
                                                        <ImageWithFallback
                                                            src={room.thumbnail}
                                                            alt=""
                                                            className={page.thumb}
                                                            fallbackClassName={page.thumbEmpty}
                                                            fallback={<span>{t("partner.rooms.photoError")}</span>}
                                                        />
                                                    ) : (
                                                        <span className={page.thumbEmpty}>{t("partner.rooms.noPhotoShort")}</span>
                                                    )}
                                                    <span>
                                                        <span className={styles.cellMain}>{room.name}</span>
                                                        <span className={styles.cellSub}>
                                                            {room.roomType?.cancellationPolicy ? t("partner.policy.freeCancel") : t("partner.policy.nonRefundable")}
                                                        </span>
                                                    </span>
                                                </Link>
                                            </td>
                                            <td className={styles.num}>{formatPrice(room.price)}</td>
                                            <td>
                                                {room.roomType ? (
                                                    <span>
                                                        <span className={styles.cellMain}>{room.roomType.roomTypeName}</span>
                                                        <span className={styles.cellSub}>{t("room.maxGuests", { count: roomCapacity(room) })}</span>
                                                    </span>
                                                ) : (
                                                    <span className={`${styles.badge} ${styles.toneWarning}`}>{t("partner.rooms.noType")}</span>
                                                )}
                                            </td>
                                            <td className={page.muted}>
                                                {amenities.length === 0
                                                    ? "—"
                                                    : amenities
                                                          .slice(0, AMENITIES_SHOWN)
                                                          .map((a) => a.name)
                                                          .join(", ") + (extra > 0 ? ` +${extra}` : "")}
                                            </td>
                                            <td>
                                                {room.thumbnail ? (
                                                    <span className={page.muted}>{t("partner.rooms.hasCover")}</span>
                                                ) : (
                                                    <span className={`${styles.badge} ${styles.toneWarning}`}>{t("partner.rooms.missingCover")}</span>
                                                )}
                                            </td>
                                            {canSeeDiscounts && (
                                                <td>
                                                    {active.length === 0 ? (
                                                        <span className={page.muted}>—</span>
                                                    ) : (
                                                        <span className={page.tags}>
                                                            {active.map((d) => (
                                                                <DiscountTag key={d.id} discount={d} />
                                                            ))}
                                                        </span>
                                                    )}
                                                </td>
                                            )}
                                            <td className={page.actionCell}>
                                                <Link href={`/partner/rooms/${room.id}`} className={styles.link}>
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
