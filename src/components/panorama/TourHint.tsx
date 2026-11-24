"use client";

import { useEffect, useState } from "react";
import { HandTapIcon } from "@phosphor-icons/react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import styles from "./TourChrome.module.css";

const SEEN_KEY = "tour360.hintSeen";
const SHOW_MS = 6000;

// Gợi ý cách đi lại, chỉ hiện ở lần mở tour đầu tiên trên trình duyệt này; tự ẩn sau vài giây
// hoặc ngay khi khách bấm/kéo. Không đọc được bộ nhớ trình duyệt thì vẫn hiện (an toàn).
export default function TourHint() {
    const { t } = useLanguage();
    const [show, setShow] = useState(false);

    useEffect(() => {
        let seen = false;
        try {
            seen = window.localStorage.getItem(SEEN_KEY) === "1";
            window.localStorage.setItem(SEEN_KEY, "1");
        } catch {
            // Chế độ ẩn danh / chặn lưu trữ: coi như chưa xem.
        }
        if (seen) return;
        // Hiện sau khi trang mở xong, không chen vào lúc render đầu.
        const showTimer = window.setTimeout(() => setShow(true), 0);
        const hideTimer = window.setTimeout(() => setShow(false), SHOW_MS);
        const hide = () => setShow(false);
        window.addEventListener("pointerdown", hide, { once: true });
        return () => {
            window.clearTimeout(showTimer);
            window.clearTimeout(hideTimer);
            window.removeEventListener("pointerdown", hide);
        };
    }, []);

    if (!show) return null;
    return (
        <div className={styles.hint} role="status">
            <HandTapIcon size={18} weight="regular" />
            {t("panorama.hint")}
        </div>
    );
}
