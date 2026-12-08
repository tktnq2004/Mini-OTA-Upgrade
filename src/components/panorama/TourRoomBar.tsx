"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { formatPrice } from "@/lib/format";
import styles from "./TourChrome.module.css";

interface TourRoomBarProps {
    hotelId: number;
    roomId: number;
    name: string;
    typeName?: string;
    price?: number;
    onClose: () => void;
}

// Thanh đáy khi đang ở trong 1 phòng: phòng nào, hạng gì, giá bao nhiêu, và nút sang trang phòng
// để đặt. Ra hành lang thì bấm vào cửa phòng trong ảnh.
export default function TourRoomBar({ hotelId, roomId, name, typeName, price, onClose }: TourRoomBarProps) {
    const { t } = useLanguage();
    const pathname = usePathname();
    const href = `/hotel/${hotelId}/room/${roomId}`;

    return (
        <div className={styles.roomBar} data-overlay-ui>
            <div className={styles.roomBarInfo}>
                <span className={styles.roomBarName}>{name}</span>
                <span className={styles.roomBarMeta}>
                    {[typeName, price ? t("panorama.perNight", { price: formatPrice(price) }) : undefined]
                        .filter(Boolean)
                        .join(" · ")}
                </span>
            </div>
            <div className={styles.roomBarActions}>
                <Link
                    href={href}
                    className={styles.primaryButton}
                    onClick={(e) => {
                        // Đang mở tour ngay trên trang của phòng này: chỉ cần đóng tour.
                        if (pathname === href) {
                            e.preventDefault();
                            onClose();
                        }
                    }}
                >
                    {t("panorama.bookRoom")}
                    <ArrowRightIcon size={14} weight="bold" />
                </Link>
            </div>
        </div>
    );
}
