"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { CaretDownIcon, CaretRightIcon, XIcon } from "@phosphor-icons/react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import type { PanoramaScene } from "./types";
import styles from "./TourChrome.module.css";

export interface AreaGroup {
    key: string;
    label: string;
    scenes: PanoramaScene[];
    // Nhóm luôn mở (khu chung); các phòng thì gập lại, bấm để mở.
    alwaysOpen?: boolean;
}

interface TourAreasPanelProps {
    title: string;
    groups: AreaGroup[];
    currentSceneId: string;
    onPick: (sceneId: string) => void;
    onClose: () => void;
}

// Khu vực: đi thẳng tới một cảnh bất kỳ — đường tắt khi không muốn đi bộ qua từng đoạn hành lang.
// Desktop: thả xuống ngay dưới thanh điều hướng; điện thoại: tấm trượt từ đáy (CSS). Khu chung mở
// sẵn, mỗi phòng là 1 nhóm gập (phòng đang đứng mở sẵn) để danh sách ngắn. Thumbnail đi qua
// next/image (ảnh nhỏ), không dùng ảnh gốc 4096 px: hàng chục ảnh gốc làm lăn danh sách bị giật.
export default function TourAreasPanel({ title, groups, currentSceneId, onPick, onClose }: TourAreasPanelProps) {
    const { t } = useLanguage();
    const panelRef = useRef<HTMLDivElement>(null);
    const currentRef = useRef<HTMLButtonElement>(null);
    const total = groups.reduce((n, g) => n + g.scenes.length, 0);
    const [open, setOpen] = useState<Set<string>>(
        () => new Set(groups.filter((g) => g.scenes.some((s) => s.id === currentSceneId)).map((g) => g.key))
    );

    useEffect(() => {
        currentRef.current?.scrollIntoView({ block: "nearest" });
    }, []);

    // Esc hoặc bấm ra ngoài (kể cả kéo ảnh 360) thì đóng; bấm lại tên cảnh trên thanh thì để
    // nút đó tự bật/tắt.
    useEffect(() => {
        const esc = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                e.stopPropagation();
                onClose();
            }
        };
        const outside = (e: PointerEvent) => {
            const target = e.target as Element | null;
            if (!target || panelRef.current?.contains(target) || target.closest("[data-areas-toggle]")) return;
            onClose();
        };
        window.addEventListener("keydown", esc, true);
        window.addEventListener("pointerdown", outside, true);
        return () => {
            window.removeEventListener("keydown", esc, true);
            window.removeEventListener("pointerdown", outside, true);
        };
    }, [onClose]);

    const toggle = (key: string) =>
        setOpen((prev) => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });

    return (
        <>
            <div className={styles.areasBackdrop} aria-hidden />
            <div ref={panelRef} className={styles.areasPanel} role="dialog" aria-label={t("panorama.areas")} data-overlay-ui>
                <div className={styles.areasHandle} aria-hidden />
                <div className={styles.areasHeader}>
                    <div className={styles.areasTitle}>
                        <span>{title}</span>
                        <small>{t("panorama.viewCount", { count: total })}</small>
                    </div>
                    <button type="button" className={styles.iconButton} onClick={onClose} aria-label={t("panorama.close")}>
                        <XIcon size={16} weight="bold" />
                    </button>
                </div>
                <div className={styles.areasScroll}>
                    {groups.map((group) => {
                        const expanded = group.alwaysOpen || open.has(group.key);
                        return (
                            <section key={group.key} className={styles.areaGroup}>
                                {group.alwaysOpen ? (
                                    <h3 className={styles.areaGroupTitle}>{group.label}</h3>
                                ) : (
                                    <button
                                        type="button"
                                        className={styles.areaGroupToggle}
                                        aria-expanded={expanded}
                                        onClick={() => toggle(group.key)}
                                    >
                                        <span>{group.label}</span>
                                        <span className={styles.areaGroupCount}>
                                            {t("panorama.viewCount", { count: group.scenes.length })}
                                            {expanded ? <CaretDownIcon size={12} weight="bold" /> : <CaretRightIcon size={12} weight="bold" />}
                                        </span>
                                    </button>
                                )}
                                {expanded && (
                                    <div className={styles.areaList}>
                                        {group.scenes.map((scene) => {
                                            const current = scene.id === currentSceneId;
                                            return (
                                                <button
                                                    key={scene.id}
                                                    ref={current ? currentRef : undefined}
                                                    type="button"
                                                    className={current ? styles.areaItemCurrent : styles.areaItem}
                                                    aria-current={current ? "location" : undefined}
                                                    onClick={() => onPick(scene.id)}
                                                >
                                                    <span className={styles.areaThumb}>
                                                        <Image src={scene.imageUrl} alt="" fill sizes="64px" className={styles.areaThumbImage} />
                                                    </span>
                                                    <span className={styles.areaName}>{shortName(scene.name, group.label)}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </section>
                        );
                    })}
                </div>
            </div>
        </>
    );
}

// "Phòng 101 – Phòng ngủ" trong nhóm "Phòng 101" -> "Phòng ngủ", đỡ lặp tên nhóm.
function shortName(name: string, groupLabel: string): string {
    const [head, ...rest] = name.split(" – ");
    return rest.length > 0 && head.trim() === groupLabel.trim() ? rest.join(" – ") : name;
}
