"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { BellIcon } from "@phosphor-icons/react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import styles from "./NotificationBell.module.css";

const PANEL_WIDTH = 300;
// Khoảng cách tối thiểu tới mép màn hình, và từ nút tới panel.
const EDGE_GAP = 16;
const PANEL_OFFSET = 6;
// Trùng breakpoint PartnerShell.module.css: dưới mức này sidebar thành thanh ngang trên cùng.
const SIDEBAR_BREAKPOINT = 860;

interface NotificationBellProps {
    // Class nút của header đang dùng (mỗi header có kiểu iconButton riêng), để chuông
    // trông giống các nút bên cạnh.
    buttonClassName: string;
    // "bottom-end": mở xuống, canh mép phải nút (header trên cùng — site, admin).
    // "top-start": mở lên, canh mép trái nút (chân sidebar partner); màn ≤860px sidebar
    // thành thanh ngang trên cùng nên tự đổi thành mở xuống.
    // Màn hẹp thì panel luôn bị kẹp cách mép màn hình 16px, không tràn ngang.
    placement?: "bottom-end" | "top-start";
}

// Chuông thông báo dùng chung cho mọi loại người dùng (khách, partner, admin).
// Backend chưa có API thông báo nên danh sách luôn rỗng — khi có API, tải danh
// sách ở đây, hiện số chưa đọc trên chuông và render từng mục trong panel.
export default function NotificationBell({ buttonClassName, placement = "bottom-end" }: NotificationBellProps) {
    const { t } = useLanguage();
    const [open, setOpen] = useState(false);
    const [panelStyle, setPanelStyle] = useState<CSSProperties>({});
    const rootRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);

    // Panel dùng position: fixed, tính theo vị trí nút trên màn hình — header admin xuống
    // dòng / cuộn được trên mobile nên không đặt cứng bằng CSS được.
    const place = () => {
        const button = buttonRef.current;
        if (!button) return;
        const rect = button.getBoundingClientRect();
        const vw = window.innerWidth;
        const width = Math.min(PANEL_WIDTH, vw - EDGE_GAP * 2);
        const openUp = placement === "top-start" && vw > SIDEBAR_BREAKPOINT;
        const preferredLeft = placement === "top-start" ? rect.left : rect.right - width;
        const left = Math.min(Math.max(preferredLeft, EDGE_GAP), vw - EDGE_GAP - width);
        setPanelStyle(
            openUp
                ? { left, width, bottom: window.innerHeight - rect.top + PANEL_OFFSET }
                : { left, width, top: rect.bottom + PANEL_OFFSET }
        );
    };

    const toggle = () => {
        if (!open) place();
        setOpen((o) => !o);
    };

    // Bấm ra ngoài hoặc nhấn Esc thì đóng.
    useEffect(() => {
        if (!open) return;
        const onPointerDown = (e: PointerEvent) => {
            if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpen(false);
        };
        document.addEventListener("pointerdown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);
        // Nút đổi chỗ khi cuộn / xoay màn hình -> đặt lại panel theo.
        window.addEventListener("resize", place);
        window.addEventListener("scroll", place, true);
        return () => {
            document.removeEventListener("pointerdown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
            window.removeEventListener("resize", place);
            window.removeEventListener("scroll", place, true);
        };
    }, [open]); // eslint-disable-line react-hooks/exhaustive-deps -- place chỉ đọc ref + placement (cố định), gắn lại mỗi lần mở là đủ

    return (
        <div className={styles.root} ref={rootRef}>
            <button
                type="button"
                ref={buttonRef}
                className={buttonClassName}
                aria-label={t("notifications.aria")}
                aria-haspopup="dialog"
                aria-expanded={open}
                onClick={toggle}
            >
                <BellIcon size={15} weight="bold" />
            </button>
            {open && (
                <div className={styles.panel} style={panelStyle} role="dialog" aria-label={t("notifications.title")}>
                    <div className={styles.header}>{t("notifications.title")}</div>
                    <div className={styles.empty}>
                        <BellIcon size={22} className={styles.emptyIcon} />
                        <p>{t("notifications.empty")}</p>
                    </div>
                </div>
            )}
        </div>
    );
}
