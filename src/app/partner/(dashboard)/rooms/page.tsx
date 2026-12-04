"use client";

import { useState } from "react";
import Link from "next/link";
import controls from "@/styles/controls.module.css";
import DiscountTag from "@/components/DiscountTag/DiscountTag";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import type { ManagerRoom } from "@/lib/admin/types";
import { formatVnd } from "@/lib/format";
import { discountsForRoom } from "@/lib/partner/roomDiscounts";
import { todayIso } from "@/lib/searchFilters";
import { usePartnerHotel } from "../../_components/PartnerHotelProvider";
import { useHotelDiscounts } from "../../_lib/useHotelDiscounts";
import { useRoomTypes } from "../../_lib/useRoomTypes";
import styles from "../../partner.module.css";
import page from "./rooms.module.css";

type Filter = "all" | "maintenance" | "discounted";

// Phòng vật lý (101, 102...) của hotel — GET /rooms/me. Giá, sức chứa lấy từ loại phòng.
// Sửa/thêm phòng ở trang riêng (/partner/rooms/{id}, /new).
export default function PartnerRoomsPage() {
    const { hasPermission } = useAdminAccess();
    const { hotel, error } = usePartnerHotel();
    const { roomTypes } = useRoomTypes();
    const { discounts, canRead: canSeeDiscounts } = useHotelDiscounts();
    const [today] = useState(todayIso);
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState<Filter>("all");

    const canCreate = hasPermission("ROOM_CREATE");
    const canUpdate = hasPermission("ROOM_UPDATE_OWN");

    const allRooms = hotel?.rooms ?? [];
    const typeOf = (room: ManagerRoom) => roomTypes?.find((t) => t.id === room.roomType?.id) ?? null;
    const roomDiscounts = (room: ManagerRoom) => discountsForRoom(discounts, room.id, today);
    const matchesFilter = (room: ManagerRoom) =>
        filter === "maintenance"
            ? room.status === "MAINTENANCE"
            : filter === "discounted"
              ? roomDiscounts(room).length > 0
              : true;
    const rooms = allRooms.filter(
        (r) => matchesFilter(r) && r.roomNumber.toLowerCase().includes(query.trim().toLowerCase())
    );

    const filters: { key: Filter; label: string; count: number }[] = [
        { key: "all", label: "Tất cả", count: allRooms.length },
        { key: "maintenance", label: "Bảo trì", count: allRooms.filter((r) => r.status === "MAINTENANCE").length },
        ...(canSeeDiscounts
            ? [{ key: "discounted" as const, label: "Đang giảm giá", count: allRooms.filter((r) => roomDiscounts(r).length > 0).length }]
            : []),
    ];

    return (
        <div>
            <header className={styles.header}>
                <div>
                    <h1 className={styles.title}>Phòng</h1>
                    <p className={styles.subtitle}>
                        {hotel ? `${allRooms.length} phòng.` : "…"} Bấm 1 phòng để mở trang {canUpdate ? "sửa" : "xem"} đầy đủ.
                    </p>
                </div>
                {canCreate && (
                    <Link href="/partner/rooms/new" className={controls.button}>
                        + Thêm phòng
                    </Link>
                )}
            </header>

            <div className={styles.toolbar}>
                <input
                    type="search"
                    className={`${controls.input} ${styles.compactInput}`}
                    placeholder="Tìm theo số phòng"
                    aria-label="Tìm phòng"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                />
                <div className={styles.tabs} role="tablist" aria-label="Lọc phòng">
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

            {error && <p className={controls.error}>{error}</p>}

            <section className={styles.cardFlush}>
                {rooms.length === 0 ? (
                    <p className={styles.empty}>
                        {!hotel && !error ? "Đang tải..." : allRooms.length === 0 ? "Chưa có phòng nào." : "Không có phòng nào khớp."}
                    </p>
                ) : (
                    <div className={styles.tableWrap}>
                        <table className={`${styles.table} ${page.table}`}>
                            <thead>
                                <tr>
                                    <th>Phòng</th>
                                    <th>Tầng</th>
                                    <th>Loại phòng</th>
                                    <th className={styles.num}>Giá / đêm</th>
                                    <th>Hướng nhìn</th>
                                    <th>Trạng thái</th>
                                    {canSeeDiscounts && <th>Giảm giá</th>}
                                    <th aria-label="Thao tác" />
                                </tr>
                            </thead>
                            <tbody>
                                {rooms.map((room) => {
                                    const type = typeOf(room);
                                    const active = roomDiscounts(room);
                                    return (
                                        <tr key={room.id}>
                                            <td>
                                                <Link href={`/partner/rooms/${room.id}`} className={styles.cellMain}>
                                                    {room.roomNumber}
                                                </Link>
                                            </td>
                                            <td>{room.floor ?? "—"}</td>
                                            <td>
                                                {room.roomType ? (
                                                    <span>
                                                        <span className={styles.cellMain}>{room.roomType.name}</span>
                                                        {type && <span className={styles.cellSub}>Tối đa {type.capacity} khách</span>}
                                                    </span>
                                                ) : (
                                                    <span className={`${styles.badge} ${styles.toneWarning}`}>Chưa gán loại</span>
                                                )}
                                            </td>
                                            <td className={styles.num}>{type ? formatVnd(type.price) : "—"}</td>
                                            <td className={page.muted}>{room.views.map((v) => v.name).join(", ") || "—"}</td>
                                            <td>
                                                {room.status === "MAINTENANCE" ? (
                                                    <span className={`${styles.badge} ${styles.toneWarning}`}>Bảo trì</span>
                                                ) : (
                                                    <span className={`${styles.badge} ${styles.toneSuccess}`}>Hoạt động</span>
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
                                                    {canUpdate ? "Sửa" : "Xem"}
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
