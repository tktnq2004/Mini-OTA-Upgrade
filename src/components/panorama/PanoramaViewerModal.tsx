"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MapTrifoldIcon } from "@phosphor-icons/react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { formatVnd } from "@/lib/format";
import type { RoomBase } from "@/lib/api/types";
import { useReducedMotion } from "./useReducedMotion";
import { usePanoramaNavigation } from "./usePanoramaNavigation";
import { carryYaw } from "@/lib/tour/geometry";
import { changesFloor } from "@/lib/tour/navKind";
import PanoramaCanvas, { type PanoramaViewHandle } from "./PanoramaCanvas";
import PanoramaViewerHeader from "./PanoramaViewerHeader";
import HotspotInfoModal from "./HotspotInfoModal";
import TourAreasPanel, { type AreaGroup } from "./TourAreasPanel";
import TourRoomBar from "./TourRoomBar";
import TourHint from "./TourHint";
import { MIN_FOV } from "./usePanoramaControls";
import type { HotspotItem, PanoramaHotspot, PanoramaScene, PanoramaTour, PanoramaView } from "./types";
import styles from "./PanoramaViewerModal.module.css";
import chrome from "./TourChrome.module.css";

const TRANSITION_FADE_IN_MS = 220;
const TRANSITION_FADE_OUT_MS = 350;
// Lưới an toàn: nếu vì lý do gì đó scene mới không bao giờ báo "sẵn sàng"
// (ảnh lỗi, mạng chậm...), vẫn phải mở lại màn hình sau tối đa khoảng này,
// không được kẹt màn đen vĩnh viễn.
const TRANSITION_MAX_WAIT_MS = 1500;
// Đi bộ: camera quay về phía điểm đến và tiến nhẹ (thu hẹp FOV) rồi mới đổi ảnh.
const WALK_FLY_MS = 280;
const WALK_FLY_ZOOM = 0.8;

type TourRoom = Pick<RoomBase, "id" | "name" | "price" | "roomType">;

interface PanoramaViewerModalProps {
    tour: PanoramaTour;
    hotelName: string;
    initialSceneId?: string;
    /** Phòng của khách sạn: để biển cửa và thanh phòng hiện tên, hạng, giá. */
    rooms?: TourRoom[];
    onClose: () => void;
}

const yawOf = ([x, , z]: [number, number, number]) => (Math.atan2(z, x) * 180) / Math.PI;

// Port của app/viewer.tsx (bản React Native) — điều phối stack điều hướng
// hotspot + hiệu ứng chuyển cảnh "fade qua màu đen" đồng bộ theo tín hiệu
// sẵn sàng thực tế (isReady từ PanoramaCanvas) thay vì đoán một khoảng thời
// gian cố định. Render qua createPortal vào document.body để đảm bảo overlay
// toàn màn hình không bao giờ bị kẹt bởi z-index/overflow của layout trang
// chi tiết phòng bên dưới.
//
// Đi lại và quyết định tách riêng (docs/TOUR_360_NAVIGATION.md): đi bộ bằng chevron trên sàn hoặc
// bấm lên sàn; mọi thứ khác (thông tin, cửa phòng, ra hành lang, lên/xuống tầng) là một kiểu điểm
// bấm có nhãn nằm đúng chỗ đã gắn. Đặt phòng nằm trên thanh phòng; bảng Khu vực là đường tắt.
export default function PanoramaViewerModal({
    tour,
    hotelName,
    initialSceneId,
    rooms,
    onClose,
}: PanoramaViewerModalProps) {
    const { t } = useLanguage();
    const reducedMotion = useReducedMotion();

    const {
        currentScene,
        selectedInfo,
        setSelectedInfo,
        handleHotspotPress,
        getSceneById,
        canGoBack,
        previousSceneId,
        goTo,
        goBack,
    } = usePanoramaNavigation({ tour, initialSceneId });

    const viewHandleRef = useRef<PanoramaViewHandle>(null);
    const [carriedView, setCarriedView] = useState<PanoramaView>();
    const [areasOpen, setAreasOpen] = useState(false);
    const movingRef = useRef(false);

    const roomById = useMemo(() => new Map((rooms ?? []).map((r) => [r.id, r])), [rooms]);

    // Đổi cảnh giữ nguyên hướng và độ zoom đang nhìn (như Street View), không mở lại ở
    // góc mặc định của ảnh mới. PanoramaCanvas remount theo key nên phải đọc trước khi đổi.
    const carryViewTo = (sceneId?: string, view = viewHandleRef.current?.getView()) => {
        const target = sceneId ? getSceneById(sceneId) : undefined;
        if (!view || !target) return;
        setCarriedView({ ...view, yaw: carryYaw(view.yaw, currentScene.heading, target.heading) });
    };

    // Nhảy thẳng tới cảnh ở xa (bảng khu vực): mở ở góc mặc định của ảnh đó. Giữ hướng nhìn chỉ hợp
    // lý khi đi sang cảnh liền kề; nhảy xa mà giữ hướng thì dễ mở ra nhìn thẳng vào tường.
    const goToScene = (sceneId: string) => {
        setCarriedView(undefined);
        goTo(sceneId);
    };

    // Đi theo 1 hotspot chuyển cảnh. Đi bộ thì camera quay về phía điểm đến và tiến nhẹ trước,
    // sang cảnh mới nhìn đúng hướng vừa đi; cửa phòng / thang máy thì đổi cảnh ngay.
    const follow = async (hs: PanoramaHotspot) => {
        const target = hs.targetSceneId ? getSceneById(hs.targetSceneId) : undefined;
        const handle = viewHandleRef.current;
        if (!target || movingRef.current) return;
        movingRef.current = true;
        try {
            const before = handle?.getView();
            if (hs.kind === "WALK" && handle && before && !reducedMotion) {
                const yaw = yawOf(hs.position);
                await handle.flyTo({ yaw, pitch: before.pitch, fov: Math.max(MIN_FOV, before.fov * WALK_FLY_ZOOM) }, WALK_FLY_MS);
                carryViewTo(target.id, { ...before, yaw });
            } else {
                carryViewTo(target.id, before);
            }
            handleHotspotPress(hs);
        } finally {
            movingRef.current = false;
        }
    };

    const [fadeOpacity, setFadeOpacity] = useState(0);
    const [fadeDurationMs, setFadeDurationMs] = useState(TRANSITION_FADE_OUT_MS);
    const [isTransitioning, setIsTransitioning] = useState(false);
    const prevSceneIdRef = useRef<string | null>(null);
    const readyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        document.body.style.overflow = "hidden";
        return () => {
            document.body.style.overflow = "";
        };
    }, []);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [onClose]);

    useEffect(() => {
        const isFirstMount = prevSceneIdRef.current === null;
        prevSceneIdRef.current = currentScene.id;
        if (isFirstMount || reducedMotion) return;

        setIsTransitioning(true);
        setFadeDurationMs(TRANSITION_FADE_IN_MS);
        setFadeOpacity(1);

        if (readyTimeoutRef.current) clearTimeout(readyTimeoutRef.current);
        readyTimeoutRef.current = setTimeout(() => {
            setFadeDurationMs(TRANSITION_FADE_OUT_MS);
            setFadeOpacity(0);
            setIsTransitioning(false);
        }, TRANSITION_MAX_WAIT_MS);

        return () => {
            if (readyTimeoutRef.current) clearTimeout(readyTimeoutRef.current);
        };
    }, [currentScene.id, reducedMotion]);

    const handleSceneReady = () => {
        if (!isTransitioning) return;
        if (readyTimeoutRef.current) {
            clearTimeout(readyTimeoutRef.current);
            readyTimeoutRef.current = null;
        }
        setFadeDurationMs(TRANSITION_FADE_OUT_MS);
        setFadeOpacity(0);
        setIsTransitioning(false);
    };

    // Hotspot của cảnh -> thứ vẽ trên ảnh: đi bộ là chevron trên sàn, còn lại là điểm bấm có nhãn.
    const hotspots: HotspotItem[] = currentScene.hotspots.flatMap((hs): HotspotItem[] => {
        if (hs.type === "INFO") {
            return [{ id: hs.id, name: hs.name, type: "INFO", kind: "INFO", position: hs.position, onPress: () => handleHotspotPress(hs) }];
        }
        const target = hs.targetSceneId ? getSceneById(hs.targetSceneId) : undefined;
        if (!target) return [];
        const kind = hs.kind ?? "WALK";
        const room = kind === "DOOR" && target.roomId != null ? roomById.get(target.roomId) : undefined;
        const typeName = room?.roomType?.roomTypeName;
        return [
            {
                id: hs.id,
                // Cửa phòng: "Phòng 102 · Standard"; ra hành lang: nhãn chung; còn lại: nhãn admin đặt.
                name:
                    kind === "DOOR" && room
                        ? [room.name, typeName].filter(Boolean).join(" · ")
                        : kind === "EXIT"
                          ? t("panorama.exitRoom")
                          : hs.name,
                type: "NAVIGATION",
                kind,
                floorChange: kind === "LINK" && changesFloor(currentScene.name, target.name, hs.name),
                position: hs.position,
                onPress: () => void follow(hs),
                previewImageUrl: target.imageUrl,
                previewLabel: room?.name ?? target.name,
                plateSubtitle: typeName,
                previewMeta: room?.price ? t("panorama.perNight", { price: formatVnd(room.price) }) : undefined,
            },
        ];
    });

    // Bảng khu vực: khu chung trước, rồi từng phòng theo thứ tự xuất hiện trong tour.
    const areaGroups = useMemo<AreaGroup[]>(() => {
        const common = tour.scenes.filter((s) => s.roomId == null);
        const byRoom = new Map<number, PanoramaScene[]>();
        for (const s of tour.scenes) {
            if (s.roomId == null) continue;
            byRoom.set(s.roomId, [...(byRoom.get(s.roomId) ?? []), s]);
        }
        const groups: AreaGroup[] = [];
        if (common.length > 0) groups.push({ key: "common", label: t("panorama.commonAreas"), scenes: common });
        for (const [roomId, scenes] of byRoom) {
            const label = roomById.get(roomId)?.name ?? scenes[0].name.split(" – ")[0];
            groups.push({ key: `room-${roomId}`, label, scenes });
        }
        return groups;
    }, [tour.scenes, roomById, t]);

    // Thanh phòng: đang ở trong phòng nào. Ra hành lang thì bấm vào cửa (biển EXIT trong ảnh).
    const roomId = currentScene.roomId ?? null;
    const room = roomId !== null ? roomById.get(roomId) : undefined;

    if (typeof document === "undefined") return null;

    return createPortal(
        <div className={styles.overlay} role="dialog" aria-modal="true" aria-label={t("panorama.viewerTitle")}>
            <PanoramaViewerHeader
                hotelName={hotelName}
                sceneName={currentScene.name}
                onClose={onClose}
                onReturn={() => {
                    carryViewTo(previousSceneId);
                    goBack();
                }}
                canReturn={canGoBack}
            />

            <PanoramaCanvas
                key={currentScene.id}
                ref={viewHandleRef}
                imageUrl={currentScene.imageUrl}
                initialView={carriedView}
                hotspots={hotspots}
                onReady={handleSceneReady}
            />

            <TourHint />

            {areasOpen && (
                <TourAreasPanel
                    groups={areaGroups}
                    currentSceneId={currentScene.id}
                    onPick={(sceneId) => {
                        setAreasOpen(false);
                        goToScene(sceneId);
                    }}
                    onClose={() => setAreasOpen(false)}
                />
            )}

            <div className={chrome.dock}>
                {tour.scenes.length > 1 && (
                    <button
                        type="button"
                        className={chrome.chipButton}
                        aria-expanded={areasOpen}
                        onClick={() => setAreasOpen((v) => !v)}
                        data-overlay-ui
                    >
                        <MapTrifoldIcon size={17} weight="regular" />
                        {t("panorama.areas")}
                    </button>
                )}
            </div>

            {/* Thanh phòng ở trên đầu: đáy màn hình để trống cho chevron đi bộ trên sàn (như Street View). */}
            {roomId !== null && (
                <div className={chrome.topCenter}>
                    <TourRoomBar
                        hotelId={tour.hotelId}
                        roomId={roomId}
                        name={room?.name ?? currentScene.name.split(" – ")[0]}
                        typeName={room?.roomType?.roomTypeName}
                        price={room?.price}
                        onClose={onClose}
                    />
                </div>
            )}

            <HotspotInfoModal info={selectedInfo} onClose={() => setSelectedInfo(null)} />

            <div
                className={styles.transitionFade}
                style={{
                    opacity: fadeOpacity,
                    transitionDuration: `${fadeDurationMs}ms`,
                    pointerEvents: isTransitioning ? "auto" : "none",
                }}
            />
        </div>,
        document.body
    );
}
