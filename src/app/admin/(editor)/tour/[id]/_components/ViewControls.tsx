"use client";

import { useState } from "react";
import {
  CompassIcon,
  CornersInIcon,
  CornersOutIcon,
  KeyboardIcon,
  MinusIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import styles from "../TourEditor.module.css";
import { useLanguage } from "@/components/i18n/LanguageProvider";

interface ViewControlsProps {
  focusMode: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  onToggleFocus: () => void;
}

// [phím, key mô tả]
const SHORTCUTS: [string, string][] = [
  ["L", "tour.shortcut.walk"],
  ["C", "tour.shortcut.door"],
  ["I", "tour.shortcut.info"],
  ["S", "tour.shortcut.map"],
  ["V", "tour.preview"],
  ["Esc", "tour.shortcut.cancel"],
  ["Ctrl S", "common.save"],
  ["Ctrl Z", "tour.undo"],
  ["Ctrl ⇧ Z", "tour.redo"],
  ["Ctrl D", "tour.shortcut.duplicate"],
  ["Del", "tour.shortcut.delete"],
  ["+ / −", "tour.shortcut.zoom"],
  ["0", "media.review.resetView"],
  ["F", "tour.shortcut.focus"],
];

// Cụm nút nổi ở góc dưới-phải ảnh: zoom, đặt lại góc nhìn, chế độ tập trung và bảng phím tắt.
export default function ViewControls({ focusMode, onZoomIn, onZoomOut, onReset, onToggleFocus }: ViewControlsProps) {
  const [helpOpen, setHelpOpen] = useState(false);
  const { t } = useLanguage();

  return (
    <div className={styles.viewControls}>
      {helpOpen && (
        <div className={styles.shortcuts} role="dialog" aria-label={t("tour.shortcuts")}>
          <p className={styles.shortcutsTitle}>{t("tour.shortcuts")}</p>
          <dl className={styles.shortcutList}>
            {SHORTCUTS.map(([keys, labelKey]) => (
              <div key={keys} className={styles.shortcutRow}>
                <dt>{t(labelKey)}</dt>
                <dd>
                  <kbd className={styles.kbdKey}>{keys}</kbd>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      <div className={styles.controlGroup}>
        <button type="button" className={styles.controlButton} onClick={onZoomIn} title={`${t("media.review.zoomIn")} (+)`} aria-label={t("media.review.zoomIn")}>
          <PlusIcon size={16} weight="bold" />
        </button>
        <button type="button" className={styles.controlButton} onClick={onZoomOut} title={`${t("media.review.zoomOut")} (−)`} aria-label={t("media.review.zoomOut")}>
          <MinusIcon size={16} weight="bold" />
        </button>
        <button type="button" className={styles.controlButton} onClick={onReset} title={`${t("media.review.resetView")} (0)`} aria-label={t("media.review.resetView")}>
          <CompassIcon size={16} />
        </button>
      </div>
      <div className={styles.controlGroup}>
        <button
          type="button"
          className={focusMode ? styles.controlButtonActive : styles.controlButton}
          onClick={onToggleFocus}
          title={`${t("tour.shortcut.focus")} (F)`}
          aria-label={t("tour.focusMode")}
          aria-pressed={focusMode}
        >
          {focusMode ? <CornersInIcon size={16} /> : <CornersOutIcon size={16} />}
        </button>
        <button
          type="button"
          className={helpOpen ? styles.controlButtonActive : styles.controlButton}
          onClick={() => setHelpOpen((v) => !v)}
          title={t("tour.shortcuts")}
          aria-label={t("tour.shortcuts")}
          aria-pressed={helpOpen}
        >
          <KeyboardIcon size={16} />
        </button>
      </div>
    </div>
  );
}
