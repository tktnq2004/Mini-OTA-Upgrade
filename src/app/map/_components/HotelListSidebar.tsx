"use client";

import { MapPinIcon, XIcon, CrosshairIcon } from "@phosphor-icons/react";
import type { HotelSearchItem } from "@/lib/hotels/search";
import styles from "./HotelListSidebar.module.css";

interface HotelListSidebarProps {
    items: HotelSearchItem[];
    // Tiêu đề kèm phạm vi, vd. "12 khách sạn trong khu vực bản đồ".
    title: string;
    onClose: () => void;
    // Bấm 1 khách sạn -> bản đồ bay tới đó (không gọi lại API).
    onFocusHotel: (item: HotelSearchItem) => void;
    onBook: (item: HotelSearchItem) => void;
    t: (key: string, params?: Record<string, string | number>) => string;
}

// Danh sách khách sạn đang hiện trên bản đồ (cùng kết quả API tìm kiếm với marker), mở
// từ nút "Xem tất cả" ở chip kết quả. Desktop/tablet: khung bên phải; mobile: tấm trượt
// ở đáy màn hình. Giữ đúng thứ tự backend trả, không sắp xếp lại.
export default function HotelListSidebar({ items, title, onClose, onFocusHotel, onBook, t }: HotelListSidebarProps) {
    return (
        <aside className={styles.sidebar} aria-label={title}>
            <header className={styles.header}>
                <h2 className={styles.title}>{title}</h2>
                <button type="button" className={styles.close} onClick={onClose} aria-label={t("map.closeList")}>
                    <XIcon size={18} weight="bold" />
                </button>
            </header>

            {items.length === 0 ? (
                <p className={styles.empty}>{t("hotelSearch.noResults")}</p>
            ) : (
                <ul className={styles.list}>
                    {items.map((item) => {
                        const hasCoords = item.lat != null && item.lon != null;
                        return (
                            <li key={item.hotelId} className={styles.item}>
                                <button
                                    type="button"
                                    className={styles.itemMain}
                                    onClick={() => onFocusHotel(item)}
                                    disabled={!hasCoords}
                                    title={hasCoords ? t("map.showOnMap") : undefined}
                                >
                                    <span className={styles.name}>{item.name}</span>
                                    <span className={styles.address}>
                                        <MapPinIcon size={12} />
                                        {item.address || [item.wardName, item.provinceName].filter(Boolean).join(", ")}
                                    </span>
                                    {item.distanceKm != null && (
                                        <span className={styles.distance}>
                                            <CrosshairIcon size={12} />
                                            {t("hotelSearch.distanceKm", { km: item.distanceKm.toFixed(1) })}
                                        </span>
                                    )}
                                </button>
                                <button type="button" className={styles.book} onClick={() => onBook(item)}>
                                    {t("map.viewRoomsAndBook")}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </aside>
    );
}
