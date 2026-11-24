"use client";

import { CursorIcon, EyeIcon, InfoIcon } from "@phosphor-icons/react";
import { WalkGlyph } from "@/components/panorama/TourIcons";
import type { HotspotType } from "@/lib/tour/types";
import styles from "../TourEditor.module.css";

export type ActiveTool = "select" | HotspotType;

interface StageToolbarProps {
  tool: ActiveTool;
  onChange: (tool: ActiveTool) => void;
  /** Đang xem như khách: ảnh hiện đúng như viewer, không đặt/kéo hotspot được. */
  preview: boolean;
  onTogglePreview: () => void;
}

const TOOLS: { id: ActiveTool; label: string; hint: string; key: string; Icon: React.ComponentType<{ size?: number; weight?: "fill" | "bold" }> }[] = [
  { id: "select", label: "Xoay", hint: "Kéo để xoay ảnh, kéo marker để dời hotspot", key: "Esc", Icon: CursorIcon },
  {
    id: "NAVIGATION",
    label: "Chuyển cảnh",
    hint: "Bấm lên ảnh để đặt lối sang panorama khác. Trên sàn (dưới đường sàn) = mũi tên đi bộ; ở cửa/tường = điểm bấm",
    key: "N",
    Icon: WalkGlyph,
  },
  { id: "INFO", label: "Thông tin", hint: "Bấm lên ảnh để đặt hotspot hiện thông tin", key: "I", Icon: InfoIcon },
];

// Thanh công cụ nổi ngay trên ảnh panorama: chọn công cụ rồi bấm lên ảnh để đặt điểm. Công cụ
// đặt điểm là "một lần" — đặt xong tự quay về "Xoay" để tránh lỡ tay bấm thêm hotspot khi
// đang định kéo ảnh.
export default function StageToolbar({ tool, onChange, preview, onTogglePreview }: StageToolbarProps) {
  return (
    <div className={styles.toolbar} role="toolbar" aria-label="Công cụ hotspot">
      {TOOLS.map(({ id, label, hint, key, Icon }) => (
        <button
          key={id}
          type="button"
          className={tool === id && !preview ? styles.toolActive : styles.tool}
          onClick={() => onChange(id)}
          aria-pressed={tool === id && !preview}
          title={`${hint} (${key})`}
        >
          <Icon size={16} weight={tool === id && !preview ? "fill" : "bold"} />
          {label}
          <span className={styles.toolKey}>{key}</span>
        </button>
      ))}
      <span className={styles.toolDivider} aria-hidden />
      <button
        type="button"
        className={preview ? styles.toolActive : styles.tool}
        onClick={onTogglePreview}
        aria-pressed={preview}
        title="Xem panorama đúng như khách thấy: mũi tên đi bộ, điểm bấm, con trỏ trên sàn (V)"
      >
        <EyeIcon size={16} weight={preview ? "fill" : "bold"} />
        Xem như khách
        <span className={styles.toolKey}>V</span>
      </button>
    </div>
  );
}
