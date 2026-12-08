"use client";

import { ArrowClockwiseIcon, ArrowCounterClockwiseIcon, EyeIcon, FloppyDiskIcon, XIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import styles from "../TourEditor.module.css";
import { useLanguage } from "@/components/i18n/LanguageProvider";

interface EditorTopBarProps {
  hotelName: string;
  sceneName: string | null;
  /** Cụm công cụ đặt ở giữa thanh. */
  tools: ReactNode;
  dirty: boolean;
  busy: boolean;
  canUndo: boolean;
  canRedo: boolean;
  preview: boolean;
  onClose: () => void;
  onSave: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onTogglePreview: () => void;
}

// Thanh trên cùng chia 3: trái = đóng + tên khách sạn/ảnh đang mở; giữa = cụm công cụ; phải = hoàn
// tác/làm lại, Xem như khách, trạng thái lưu, Lưu.
export default function EditorTopBar({
  hotelName,
  sceneName,
  tools,
  dirty,
  busy,
  canUndo,
  canRedo,
  preview,
  onClose,
  onSave,
  onUndo,
  onRedo,
  onTogglePreview,
}: EditorTopBarProps) {
  const { t } = useLanguage();
  return (
    <header className={styles.topbar}>
      <div className={styles.topLeft}>
        <button type="button" className={styles.iconButton} onClick={onClose} title={t("tour.closeEditor")} aria-label={t("common.close")}>
          <XIcon size={17} weight="bold" />
        </button>
        <span className={styles.divider} />
        <div className={styles.titleBlock}>
          <span className={styles.hotelName}>{hotelName || t("admin.users.colHotel")}</span>
          <span className={styles.breadcrumb}>
            Tour 360°{sceneName && <span className={styles.breadcrumbCurrent}> · {sceneName}</span>}
          </span>
        </div>
      </div>

      <div className={styles.topCenter}>{tools}</div>

      <div className={styles.topRight}>
        <button type="button" className={styles.iconButton} onClick={onUndo} disabled={!canUndo} title={`${t("tour.undo")} (Ctrl+Z)`} aria-label={t("tour.undo")}>
          <ArrowCounterClockwiseIcon size={17} />
        </button>
        <button type="button" className={styles.iconButton} onClick={onRedo} disabled={!canRedo} title={`${t("tour.redo")} (Ctrl+Shift+Z)`} aria-label={t("tour.redo")}>
          <ArrowClockwiseIcon size={17} />
        </button>
        <span className={styles.divider} />
        <button
          type="button"
          className={preview ? styles.ghostButtonActive : styles.ghostButton}
          onClick={onTogglePreview}
          aria-pressed={preview}
          title={t("tour.previewHint")}
        >
          <EyeIcon size={16} weight={preview ? "fill" : "bold"} />
          <span className={styles.hideNarrow}>{t("tour.preview")}</span>
        </button>
        <span className={styles.saveState} title={dirty ? t("tour.dirtyHint") : t("tour.savedHint")}>
          <span className={dirty ? styles.dotDirty : styles.dot} />
          <span className={styles.hideNarrow}>{dirty ? t("tour.unsaved") : t("common.saved")}</span>
        </span>
        <button type="button" className={styles.primaryButton} disabled={busy || !dirty} onClick={onSave} title={t("tour.saveHint")}>
          <FloppyDiskIcon size={15} weight="bold" />
          {busy ? t("common.saving") : t("common.save")}
        </button>
      </div>
    </header>
  );
}
