"use client";

import { HandIcon, InfoIcon, MapTrifoldIcon } from "@phosphor-icons/react";
import { TourKindIcon, WalkGlyph } from "@/components/panorama/TourIcons";
import type { EditorTool } from "../_lib/tools";
import styles from "../TourEditor.module.css";
import { useLanguage } from "@/components/i18n/LanguageProvider";

interface ToolGroupProps {
  tool: EditorTool;
  onChange: (tool: EditorTool) => void;
  /** Đang xem như khách: không đặt/kéo điểm được, không nút nào sáng. */
  disabled: boolean;
  mapOpen: boolean;
  onOpenMap: () => void;
}

const TOOLS: { id: EditorTool; labelKey: string; hintKey: string; key: string; icon: React.ReactNode }[] = [
  { id: "ROTATE", labelKey: "tour.tool.rotate", hintKey: "tour.tool.rotateHint", key: "Esc", icon: <HandIcon size={18} weight="bold" /> },
  { id: "WALK", labelKey: "tour.tool.walk", hintKey: "tour.tool.walkHint", key: "L", icon: <WalkGlyph size={18} /> },
  { id: "DOOR", labelKey: "tour.tool.door", hintKey: "tour.tool.doorHint", key: "C", icon: <TourKindIcon kind="DOOR" size={18} /> },
  { id: "INFO", labelKey: "tour.tool.info", hintKey: "tour.tool.infoHint", key: "I", icon: <InfoIcon size={18} weight="bold" /> },
];

// Cụm nút giữa thanh trên cùng: Xoay · Lối đi · Cửa · Thông tin, rồi Sơ đồ khách sạn. Chọn một nút
// gắn rồi bấm lên ảnh để đặt điểm; đặt xong tự quay về Xoay để không lỡ tay đặt thêm.
export default function ToolGroup({ tool, onChange, disabled, mapOpen, onOpenMap }: ToolGroupProps) {
  const { t } = useLanguage();
  return (
    <div className={styles.toolGroup} role="toolbar" aria-label={t("tour.tool.groupAria")}>
      {TOOLS.map(({ id, labelKey, hintKey, key, icon }) => {
        const active = tool === id && !disabled;
        return (
          <button
            key={id}
            type="button"
            className={active ? styles.toolActive : styles.tool}
            onClick={() => onChange(id)}
            aria-pressed={active}
            title={t("tour.withKey", { text: t(hintKey), key })}
          >
            {icon}
            <span className={styles.toolLabel}>{t(labelKey)}</span>
          </button>
        );
      })}
      <span className={styles.toolDivider} aria-hidden />
      <button
        type="button"
        className={mapOpen ? styles.toolActive : styles.tool}
        onClick={onOpenMap}
        aria-pressed={mapOpen}
        title={t("tour.tool.mapHint")}
      >
        <MapTrifoldIcon size={18} weight="bold" />
        <span className={styles.toolLabel}>{t("tour.tool.map")}</span>
      </button>
    </div>
  );
}
