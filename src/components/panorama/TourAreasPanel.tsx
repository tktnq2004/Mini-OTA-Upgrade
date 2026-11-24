"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { XIcon } from "@phosphor-icons/react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import type { PanoramaScene } from "./types";
import styles from "./TourChrome.module.css";

export interface AreaGroup {
    key: string;
    label: string;
    scenes: PanoramaScene[];
}

interface TourAreasPanelProps {
    groups: AreaGroup[];
    currentSceneId: string;
    onPick: (sceneId: string) => void;
    onClose: () => void;
}

// Danh sách khu vực: đi thẳng tới một cảnh bất kỳ (khu chung, rồi từng phòng) — đường tắt khi
// không muốn đi bộ qua từng đoạn hành lang. Thumbnail đi qua next/image (ảnh nhỏ), không dùng
// ảnh gốc 4096 px: hàng chục ảnh gốc làm trình duyệt giải mã lại liên tục, lăn danh sách bị giật.
export default function TourAreasPanel({ groups, currentSceneId, onPick, onClose }: TourAreasPanelProps) {
    const { t } = useLanguage();
    const currentRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        currentRef.current?.scrollIntoView({ block: "center" });
    }, []);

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

    return (
        <div className={styles.areasPanel} role="dialog" aria-label={t("panorama.areas")} data-overlay-ui>
            <div className={styles.areasHeader}>
                <span>{t("panorama.areas")}</span>
                <button type="button" className={styles.iconButton} onClick={onClose} aria-label={t("panorama.close")}>
                    <XIcon size={16} weight="bold" />
                </button>
            </div>
            <div className={styles.areasScroll}>
                {groups.map((group) => (
                    <section key={group.key} className={styles.areaGroup}>
                        <h3 className={styles.areaGroupTitle}>{group.label}</h3>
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
                                            <Image src={scene.imageUrl} alt="" fill sizes="88px" className={styles.areaThumbImage} />
                                        </span>
                                        <span className={styles.areaName}>{shortName(scene.name, group.label)}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                ))}
            </div>
        </div>
    );
}

// "Phòng 101 – Phòng ngủ" trong nhóm "Phòng 101" -> "Phòng ngủ", đỡ lặp tên nhóm.
function shortName(name: string, groupLabel: string): string {
    const [head, ...rest] = name.split(" – ");
    return rest.length > 0 && head.trim() === groupLabel.trim() ? rest.join(" – ") : name;
}
