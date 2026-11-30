"use client";

import { HandIcon, InfoIcon, MapTrifoldIcon } from "@phosphor-icons/react";
import { TourKindIcon, WalkGlyph } from "@/components/panorama/TourIcons";
import type { EditorTool } from "../_lib/tools";
import styles from "../TourEditor.module.css";

interface ToolGroupProps {
  tool: EditorTool;
  onChange: (tool: EditorTool) => void;
  /** Đang xem như khách: không đặt/kéo điểm được, không nút nào sáng. */
  disabled: boolean;
  mapOpen: boolean;
  onOpenMap: () => void;
}

const TOOLS: { id: EditorTool; label: string; hint: string; key: string; icon: React.ReactNode }[] = [
  { id: "ROTATE", label: "Xoay", hint: "Kéo để xoay ảnh, kéo một điểm để dời nó", key: "Esc", icon: <HandIcon size={18} weight="bold" /> },
  { id: "WALK", label: "Lối đi", hint: "Bấm lên sàn theo hướng khách sẽ đi tới", key: "L", icon: <WalkGlyph size={18} /> },
  { id: "DOOR", label: "Cửa", hint: "Bấm lên cửa phòng, cửa thang máy hoặc cửa ra", key: "C", icon: <TourKindIcon kind="DOOR" size={18} /> },
  { id: "INFO", label: "Thông tin", hint: "Bấm lên đồ vật hoặc chỗ muốn giới thiệu", key: "I", icon: <InfoIcon size={18} weight="bold" /> },
];

// Cụm nút giữa thanh trên cùng: Xoay · Lối đi · Cửa · Thông tin, rồi Sơ đồ khách sạn. Chọn một nút
// gắn rồi bấm lên ảnh để đặt điểm; đặt xong tự quay về Xoay để không lỡ tay đặt thêm.
export default function ToolGroup({ tool, onChange, disabled, mapOpen, onOpenMap }: ToolGroupProps) {
  return (
    <div className={styles.toolGroup} role="toolbar" aria-label="Công cụ gắn điểm">
      {TOOLS.map(({ id, label, hint, key, icon }) => {
        const active = tool === id && !disabled;
        return (
          <button
            key={id}
            type="button"
            className={active ? styles.toolActive : styles.tool}
            onClick={() => onChange(id)}
            aria-pressed={active}
            title={`${hint} (phím ${key})`}
          >
            {icon}
            <span className={styles.toolLabel}>{label}</span>
          </button>
        );
      })}
      <span className={styles.toolDivider} aria-hidden />
      <button
        type="button"
        className={mapOpen ? styles.toolActive : styles.tool}
        onClick={onOpenMap}
        aria-pressed={mapOpen}
        title="Sơ đồ khách sạn: xem cả tour, bấm vào ô nào thì tới ảnh đó (phím S)"
      >
        <MapTrifoldIcon size={18} weight="bold" />
        <span className={styles.toolLabel}>Sơ đồ</span>
      </button>
    </div>
  );
}
