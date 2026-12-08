"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { XIcon } from "@phosphor-icons/react";
import type { TourScene } from "@/lib/tour/types";
import { buildSiteMap, type MapNode } from "../_lib/siteMap";
import styles from "../TourEditor.module.css";
import { useLanguage } from "@/components/i18n/LanguageProvider";

interface SiteMapDialogProps {
  scenes: TourScene[];
  rooms: { id: number; name: string }[];
  currentSceneId: string | null;
  onPick: (sceneId: string) => void;
  onClose: () => void;
}

interface Line {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  twoWay: boolean;
}

// Sơ đồ khách sạn: mỗi tầng 1 dải, ảnh khu chung ở trên, các phòng ở dưới. Đường liền = đi được 2 chiều,
// nét đứt cam = một chiều (thiếu lối quay về); phòng viền cam = chưa có cửa vào. Bấm ô nào thì mở ảnh đó.
// Ô là HTML (tự xuống dòng khi tầng nhiều ảnh); đường nối vẽ SVG theo vị trí đo được của các ô.
export default function SiteMapDialog({ scenes, rooms, currentSceneId, onPick, onClose }: SiteMapDialogProps) {
  const { t } = useLanguage();
  const map = useMemo(() => buildSiteMap(scenes, rooms, t), [scenes, rooms, t]);
  const boardRef = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [onClose]);

  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const measure = () => {
      const base = board.getBoundingClientRect();
      const center = (key: string) => {
        const el = board.querySelector<HTMLElement>(`[data-map-key="${CSS.escape(key)}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.left - base.left + r.width / 2, y: r.top - base.top + r.height / 2 };
      };
      const next: Line[] = [];
      for (const e of map.edges) {
        const a = center(e.from);
        const b = center(e.to);
        if (a && b) next.push({ key: `${e.from}|${e.to}`, x1: a.x, y1: a.y, x2: b.x, y2: b.y, twoWay: e.twoWay });
      }
      setLines(next);
      setSize({ w: board.scrollWidth, h: board.scrollHeight });
    };
    // ResizeObserver gọi measure ngay khi bắt đầu theo dõi, rồi mỗi lần bảng đổi cỡ.
    const ro = new ResizeObserver(measure);
    ro.observe(board);
    return () => ro.disconnect();
  }, [map]);

  const node = (n: MapNode, room?: { reachable: boolean }) => {
    const current = n.sceneId === currentSceneId || (room && scenes.find((s) => s.id === currentSceneId)?.roomId === Number(n.key.slice(5)));
    const cls = current ? styles.mapNodeActive : room && !room.reachable ? styles.mapNodeWarn : styles.mapNode;
    return (
      <button
        key={n.key}
        type="button"
        data-map-key={n.key}
        className={`${cls} ${room ? styles.mapRoom : ""}`}
        onClick={() => onPick(n.sceneId)}
        title={room && !room.reachable ? t("tour.map.noDoor", { name: n.label }) : t("tour.map.open", { name: n.label })}
      >
        {!room && (
          <span className={styles.mapThumb}>
            <Image src={n.imageUrl} alt="" fill sizes="48px" className={styles.sceneThumb} />
          </span>
        )}
        <span className={styles.mapLabel}>{n.label}</span>
      </button>
    );
  };

  return (
    <div className={styles.mapOverlay} role="dialog" aria-modal="true" aria-label={t("tour.shortcut.map")} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={styles.mapDialog}>
        <div className={styles.mapHead}>
          <div>
            <p className={styles.mapTitle}>{t("tour.shortcut.map")}</p>
            <p className={styles.hint}>{t("tour.map.hint")}</p>
          </div>
          <div className={styles.mapLegend}>
            <span><i className={styles.legendSolid} /> {t("tour.map.twoWay")}</span>
            <span><i className={styles.legendDash} /> {t("tour.map.oneWay")}</span>
            <span><i className={styles.legendRoomWarn} /> {t("tour.map.roomNoDoor")}</span>
          </div>
          <button type="button" className={styles.iconButton} onClick={onClose} aria-label={t("tour.map.close")} title={`${t("common.close")} (Esc)`}>
            <XIcon size={17} weight="bold" />
          </button>
        </div>

        <div className={styles.mapScroll}>
          <div className={styles.mapBoard} ref={boardRef}>
            <svg className={styles.mapLines} width={size.w} height={size.h} aria-hidden>
              {lines.map((l) => (
                <line
                  key={l.key}
                  x1={l.x1}
                  y1={l.y1}
                  x2={l.x2}
                  y2={l.y2}
                  className={l.twoWay ? styles.mapLine : styles.mapLineOneWay}
                />
              ))}
            </svg>
            {map.floors.length === 0 && <p className={styles.hint}>{t("tour.map.empty")}</p>}
            {map.floors.map((floor) => (
              <section key={floor.key} className={styles.mapFloor}>
                <p className={styles.mapFloorLabel}>{floor.label}</p>
                {floor.nodes.length > 0 && <div className={styles.mapRow}>{floor.nodes.map((n) => node(n))}</div>}
                {floor.rooms.length > 0 && <div className={styles.mapRow}>{floor.rooms.map((r) => node(r, r))}</div>}
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
