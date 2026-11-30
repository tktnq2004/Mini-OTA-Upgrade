"use client";

import { ArrowLeftIcon, CaretDownIcon, XIcon } from "@phosphor-icons/react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import styles from "./TourChrome.module.css";

interface TourNavBarProps {
    sceneName: string;
    canReturn: boolean;
    onReturn: () => void;
    onClose: () => void;
    // Không truyền = tour chỉ có 1 cảnh: tên cảnh chỉ để đọc, không mở được Khu vực.
    onToggleAreas?: () => void;
    areasOpen: boolean;
}

// Một thanh duy nhất ở góc trên trái: [← | tên cảnh ▾ | ✕]. Tên cảnh kiêm nút Khu vực, nên
// màn hình chỉ còn 1 thứ thay cho Quay lại + Đóng + khung tên + nút Khu vực; đáy để trống cho
// chevron đi bộ. ← chỉ hiện khi đã đi qua cảnh khác.
export default function TourNavBar({ sceneName, canReturn, onReturn, onClose, onToggleAreas, areasOpen }: TourNavBarProps) {
    const { t } = useLanguage();

    return (
        <div className={areasOpen ? `${styles.navBar} ${styles.navBarOpen}` : styles.navBar} data-overlay-ui>
            {canReturn && (
                <button
                    type="button"
                    className={styles.navIcon}
                    onClick={onReturn}
                    aria-label={t("panorama.return")}
                    title={t("panorama.return")}
                >
                    <ArrowLeftIcon size={18} weight="bold" />
                </button>
            )}
            {onToggleAreas ? (
                <button
                    type="button"
                    className={styles.navScene}
                    onClick={onToggleAreas}
                    aria-expanded={areasOpen}
                    aria-haspopup="dialog"
                    title={t("panorama.areas")}
                    data-areas-toggle
                >
                    <span className={styles.navSceneName}>{sceneName}</span>
                    <CaretDownIcon size={14} weight="bold" className={styles.navCaret} />
                </button>
            ) : (
                <span className={styles.navScene}>
                    <span className={styles.navSceneName}>{sceneName}</span>
                </span>
            )}
            <button
                type="button"
                className={styles.navIcon}
                onClick={onClose}
                aria-label={t("panorama.close")}
                title={t("panorama.close")}
            >
                <XIcon size={18} weight="bold" />
            </button>
        </div>
    );
}
