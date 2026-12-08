"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CaretUpIcon, XIcon } from "@phosphor-icons/react";
import styles from "../TourEditor.module.css";
import { useLanguage } from "@/components/i18n/LanguageProvider";

interface SceneChipProps {
  sceneName: string;
  pointCount: number;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  /** Danh sách điểm trong ảnh (bấm để xoay tới). */
  points: ReactNode;
  /** Đổi tên ảnh, đặt làm ảnh bắt đầu. */
  settings: ReactNode;
}

// Góc dưới-trái ảnh: tên ảnh đang mở + số điểm. Bấm mở thẻ "Ảnh này": các điểm trong ảnh (kể cả điểm
// sau lưng, khó thấy) và tên ảnh / ảnh bắt đầu — thay cho tab "Panorama" của cột phải cũ.
export default function SceneChip({ sceneName, pointCount, open, onToggle, onClose, points, settings }: SceneChipProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const { t } = useLanguage();

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) onClose();
    };
    window.addEventListener("pointerdown", outside, true);
    return () => window.removeEventListener("pointerdown", outside, true);
  }, [open, onClose]);

  return (
    <div className={styles.sceneChipWrap} ref={rootRef}>
      {open && (
        <div className={styles.sceneCard} role="dialog" aria-label={t("tour.thisPhoto")}>
          <div className={styles.floatCardHead}>
            <span className={styles.floatCardTitle}>{t("tour.thisPhoto")}</span>
            <button type="button" className={styles.iconButton} onClick={onClose} aria-label={t("common.close")}>
              <XIcon size={15} weight="bold" />
            </button>
          </div>
          <div className={styles.sceneCardBody}>
            <p className={styles.sectionTitle}>{t("tour.pointsInPhoto", { count: pointCount })}</p>
            {points}
            <div className={styles.divideTop} />
            {settings}
          </div>
        </div>
      )}
      <button type="button" className={styles.sceneChip} onClick={onToggle} aria-expanded={open}>
        <span className={styles.sceneChipName}>{sceneName}</span>
        <span className={styles.sceneChipMeta}>
          {t("tour.pointsRename", { count: pointCount })}
          <CaretUpIcon size={11} weight="bold" />
        </span>
      </button>
    </div>
  );
}
