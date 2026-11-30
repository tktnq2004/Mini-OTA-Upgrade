"use client";

import { ArrowClockwiseIcon, ArrowCounterClockwiseIcon, EyeIcon, FloppyDiskIcon, XIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import styles from "../TourEditor.module.css";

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
  return (
    <header className={styles.topbar}>
      <div className={styles.topLeft}>
        <button type="button" className={styles.iconButton} onClick={onClose} title="Đóng trình chỉnh sửa" aria-label="Đóng">
          <XIcon size={17} weight="bold" />
        </button>
        <span className={styles.divider} />
        <div className={styles.titleBlock}>
          <span className={styles.hotelName}>{hotelName || "Khách sạn"}</span>
          <span className={styles.breadcrumb}>
            Tour 360°{sceneName && <span className={styles.breadcrumbCurrent}> · {sceneName}</span>}
          </span>
        </div>
      </div>

      <div className={styles.topCenter}>{tools}</div>

      <div className={styles.topRight}>
        <button type="button" className={styles.iconButton} onClick={onUndo} disabled={!canUndo} title="Hoàn tác (Ctrl+Z)" aria-label="Hoàn tác">
          <ArrowCounterClockwiseIcon size={17} />
        </button>
        <button type="button" className={styles.iconButton} onClick={onRedo} disabled={!canRedo} title="Làm lại (Ctrl+Shift+Z)" aria-label="Làm lại">
          <ArrowClockwiseIcon size={17} />
        </button>
        <span className={styles.divider} />
        <button
          type="button"
          className={preview ? styles.ghostButtonActive : styles.ghostButton}
          onClick={onTogglePreview}
          aria-pressed={preview}
          title="Xem ảnh đúng như khách thấy, bấm lối đi để đi thử (phím V)"
        >
          <EyeIcon size={16} weight={preview ? "fill" : "bold"} />
          <span className={styles.hideNarrow}>Xem như khách</span>
        </button>
        <span className={styles.saveState} title={dirty ? "Ảnh đang mở có thay đổi chưa lưu" : "Mọi thay đổi đã được lưu"}>
          <span className={dirty ? styles.dotDirty : styles.dot} />
          <span className={styles.hideNarrow}>{dirty ? "Chưa lưu" : "Đã lưu"}</span>
        </span>
        <button type="button" className={styles.primaryButton} disabled={busy || !dirty} onClick={onSave} title="Lưu các điểm của ảnh đang mở (Ctrl+S)">
          <FloppyDiskIcon size={15} weight="bold" />
          {busy ? "Đang lưu..." : "Lưu"}
        </button>
      </div>
    </header>
  );
}
