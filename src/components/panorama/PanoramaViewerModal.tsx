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
import { DEFAULT_WALK_BOX, fitWalkBox, makeWalkStep, type WalkBox } from "@/lib/tour/walkProxy";
import { panoSampler } from "./panoPixels";
import PanoramaCanvas, { type PanoramaViewHandle } from "./PanoramaCanvas";
import PanoramaViewerHeader from "./PanoramaViewerHeader";
import HotspotInfoModal from "./HotspotInfoModal";
import TourAreasPanel, { type AreaGroup } from "./TourAreasPanel";
import TourRoomBar from "./TourRoomBar";
import TourHint from "./TourHint";
import { MAX_FOV, MIN_FOV } from "./usePanoramaControls";
import type { HotspotItem, PanoramaHotspot, PanoramaScene, PanoramaTour, PanoramaView } from "./types";
import styles from "./PanoramaViewerModal.module.css";
import chrome from "./TourChrome.module.css";

// Hai kiểu chuyển cảnh (docs/TOUR_360_NAVIGATION.md mục 2.5):
//  - walk  (đi bộ, như Street View): KHÔNG quay đầu — giữ nguyên hướng đang nhìn, camera trượt thẳng từ
//    chỗ chụp này sang chỗ chụp kia; hai ảnh dán lên cùng một khối phòng xấp xỉ (lib/tour/walkProxy.ts)
//    nên sàn trôi dưới chân, tường/cửa lướt qua, không gian cũ trượt liền sang không gian mới. Xong bước
//    thì cảnh mới (nạp bên dưới, cùng hướng nhìn) thay chỗ — hai khung giống hệt nên không thấy chỗ nối;
//  - portal (vào/ra: cửa phòng, ra hành lang, lên/xuống tầng, nhà hàng...): tiến nhanh về phía cửa,
//    cảnh cũ tối + mờ dần như bước qua ngưỡng, cảnh mới sáng dần, hơi thu nhỏ rồi trở về.
//  - fade: Quay lại / nhảy qua bảng Khu vực / giảm chuyển động — chỉ hoà ảnh.
type TransitionKind = "walk" | "portal" | "fade";
const MOTION = {
    portal: { flyMs: 320, flyZoom: 0.6, startZoom: 1.14, arriveMs: 750 },
} as const;
// Thời gian 1 bước đi theo quãng đường (đơn vị chiều cao mắt): bước xa đi lâu hơn một chút.
const WALK = { baseMs: 420, msPerUnit: 110, minMs: 650, maxMs: 1200 };
const walkMs = (distance: number) => Math.min(WALK.maxMs, Math.max(WALK.minMs, WALK.baseMs + WALK.msPerUnit * distance));
// Lưới an toàn: cảnh mới không báo "sẵn sàng" (mạng rất chậm...) thì sau chừng này vẫn hoà sang.
const TRANSITION_MAX_WAIT_MS = 2500;
// Tải trước ảnh các nơi đến của cảnh đang xem, sau khi cảnh đã hiện xong một nhịp.
const PRELOAD_DELAY_MS = 500;

interface Leaving {
    scene: PanoramaScene;
    view: PanoramaView;
    kind: TransitionKind;
    /** hold: cảnh cũ còn che, chờ ảnh mới tải xong; out: đang chạy hiệu ứng rời đi. */
    phase: "hold" | "out";
}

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
const pitchOf = ([x, y, z]: [number, number, number]) => (Math.atan2(y, Math.hypot(x, z)) * 180) / Math.PI;
const NO_HOTSPOTS: HotspotItem[] = [];

// Port của app/viewer.tsx (bản React Native) — điều phối stack điều hướng
// hotspot + hiệu ứng chuyển cảnh (đi bộ / vào-ra) đồng bộ theo tín hiệu sẵn
// sàng thực tế (ảnh mới đã vẽ xong, isReady từ PanoramaCanvas) thay vì đoán
// một khoảng thời gian cố định. Render qua createPortal vào document.body để đảm bảo overlay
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

    // ---------- Chuyển cảnh ----------
    // Cảnh cũ không bị gỡ ngay: nó nằm đè lên cảnh mới (cùng key nên giữ nguyên khung 3D đã tải), chờ
    // ảnh mới vẽ xong rồi mới chạy hiệu ứng rời đi. Nhờ vậy không còn chớp màn đen giữa 2 cảnh.
    const [leaving, setLeaving] = useState<Leaving | null>(null);
    const arriveRef = useRef<{ fov: number; ms: number; easing?: "out" | "inOut" } | null>(null);
    // Đang trượt sang cảnh kế: ẩn chevron/điểm bấm của cảnh hiện tại (chúng không còn đúng chỗ).
    const [walking, setWalking] = useState(false);
    // Khối phòng đã dò cho từng bước "cảnh A>cảnh B" (dò lúc rảnh, sau khi cảnh hiện xong).
    const walkBoxesRef = useRef(new Map<string, WalkBox>());
    const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const beginLeave = (kind: TransitionKind, view: PanoramaView | undefined) => {
        if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
        setLeaving(view ? { scene: currentScene, view, kind, phase: "hold" } : null);
        holdTimerRef.current = setTimeout(
            () => setLeaving((l) => (l && l.phase === "hold" ? { ...l, phase: "out" } : l)),
            TRANSITION_MAX_WAIT_MS
        );
    };

    // Ảnh cảnh mới đã vẽ xong: cảnh cũ bắt đầu rời đi, camera cảnh mới "đến nơi" (zoom về bình thường).
    const handleSceneReady = () => {
        if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
        setLeaving((l) => (l && l.phase === "hold" ? { ...l, phase: "out" } : l));
        const arrive = arriveRef.current;
        const handle = viewHandleRef.current;
        arriveRef.current = null;
        if (arrive && handle) {
            const v = handle.getView();
            void handle.flyTo({ yaw: v.yaw, pitch: v.pitch, fov: arrive.fov }, arrive.ms, arrive.easing);
        }
    };

    useEffect(
        () => () => {
            if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
        },
        []
    );

    // Nhảy thẳng tới cảnh ở xa (bảng khu vực): mở ở góc mặc định của ảnh đó. Giữ hướng nhìn chỉ hợp
    // lý khi đi sang cảnh liền kề; nhảy xa mà giữ hướng thì dễ mở ra nhìn thẳng vào tường.
    const goToScene = (sceneId: string) => {
        if (sceneId === currentScene.id) return;
        beginLeave("fade", viewHandleRef.current?.getView());
        arriveRef.current = null;
        setCarriedView(undefined);
        goTo(sceneId);
    };

    const goBackWithFade = () => {
        beginLeave("fade", viewHandleRef.current?.getView());
        arriveRef.current = null;
        carryViewTo(previousSceneId);
        goBack();
    };

    // Đi theo 1 hotspot chuyển cảnh: đi bộ (walk) hoặc vào/ra (portal).
    const follow = async (hs: PanoramaHotspot) => {
        const target = hs.targetSceneId ? getSceneById(hs.targetSceneId) : undefined;
        const handle = viewHandleRef.current;
        if (!target || movingRef.current || leaving) return;
        movingRef.current = true;
        try {
            const before = handle?.getView();
            const kind: TransitionKind = hs.kind === "WALK" ? "walk" : "portal";
            const yaw = yawOf(hs.position);
            if (kind === "walk" && handle && before) {
                // Trượt thẳng sang chỗ đứng mới, giữ nguyên hướng nhìn (không quay đầu). Bước trượt chạy
                // trên canvas hiện tại; xong mới đổi cảnh — cảnh mới mở đúng khung hình cuối của bước trượt.
                // Giảm chuyển động vẫn trượt: đây là chính thao tác đi do khách bấm, ngắn, không nhoè/loé.
                const step = makeWalkStep(yaw, pitchOf(hs.position), currentScene.heading, target.heading);
                const box = walkBoxesRef.current.get(`${currentScene.id}>${target.id}`) ?? DEFAULT_WALK_BOX;
                setWalking(true);
                const walked = await handle.walk({ targetUrl: target.imageUrl, step, box, ms: walkMs(step.distance) });
                const view = handle.getView();
                beginLeave(walked ? "walk" : "fade", view);
                arriveRef.current = null;
                carryViewTo(target.id, view);
                handleHotspotPress(hs);
                setWalking(false);
                return;
            }
            // Giảm chuyển động: vào/ra không bay camera, không zoom — vẫn tối rồi sáng lại (CSS bỏ nhoè +
            // phóng), đổi độ sáng không phải chuyển động.
            if (!handle || !before || reducedMotion) {
                beginLeave(kind === "walk" ? "fade" : "portal", before);
                arriveRef.current = null;
                carryViewTo(target.id, before);
                handleHotspotPress(hs);
                return;
            }
            const m = MOTION.portal;
            const pitch = (before.pitch + pitchOf(hs.position)) / 2;
            await handle.flyTo({ yaw, pitch, fov: Math.max(MIN_FOV, before.fov * m.flyZoom) }, m.flyMs);
            beginLeave("portal", handle.getView());
            arriveRef.current = { fov: before.fov, ms: m.arriveMs };
            const startFov = Math.min(MAX_FOV, Math.max(MIN_FOV, before.fov * m.startZoom));
            carryViewTo(target.id, { yaw, pitch: before.pitch, fov: startFov });
            handleHotspotPress(hs);
        } finally {
            movingRef.current = false;
        }
    };

    // Tải trước ảnh các nơi đến của cảnh đang xem (trình duyệt giữ trong cache, three.js nạp lại với
    // cùng chế độ CORS nên dùng lại được) — bấm đi là ảnh đã có, hiệu ứng không bị khựng vì chờ tải.
    const preloadedRef = useRef(new Set<string>());
    useEffect(() => {
        const urls = currentScene.hotspots
            .map((hs) => (hs.targetSceneId ? getSceneById(hs.targetSceneId)?.imageUrl : undefined))
            .filter((u): u is string => Boolean(u) && !preloadedRef.current.has(u as string));
        if (urls.length === 0) return;
        const timer = setTimeout(() => {
            for (const url of urls) {
                preloadedRef.current.add(url);
                const img = new Image();
                img.crossOrigin = "anonymous";
                img.decoding = "async";
                img.src = url;
            }
        }, PRELOAD_DELAY_MS);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentScene.id]);

    // Dò khối phòng cho từng lối đi bộ của cảnh đang xem (so khớp 2 ảnh thu nhỏ) để bước trượt ít bóng
    // đôi. Chạy lúc rảnh, mỗi lối một nhịp; chưa dò xong mà khách đã bấm thì dùng khối mặc định.
    useEffect(() => {
        const scene = currentScene;
        const jobs = scene.hotspots.filter(
            (hs) => hs.kind === "WALK" && hs.targetSceneId && !walkBoxesRef.current.has(`${scene.id}>${hs.targetSceneId}`)
        );
        if (jobs.length === 0) return;
        let cancelled = false;
        const timer = setTimeout(async () => {
            for (const hs of jobs) {
                const target = getSceneById(hs.targetSceneId as string);
                if (!target || cancelled) continue;
                const [a, b] = await Promise.all([panoSampler(scene.imageUrl), panoSampler(target.imageUrl)]);
                if (!a || !b || cancelled) continue;
                const step = makeWalkStep(yawOf(hs.position), pitchOf(hs.position), scene.heading, target.heading);
                walkBoxesRef.current.set(`${scene.id}>${target.id}`, fitWalkBox(a, b, step));
                await new Promise((r) => setTimeout(r, 0));
            }
        }, PRELOAD_DELAY_MS * 2);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentScene.id]);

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

    // Cảnh vừa rời đi (nếu đang chuyển). Quay lại đúng cảnh đang rời thì bỏ hiệu ứng.
    const leavingScene = leaving && leaving.scene.id !== currentScene.id ? leaving.scene : null;
    const LEAVE_CLASS: Record<TransitionKind, string> = {
        walk: styles.leaveWalk,
        portal: styles.leavePortal,
        fade: styles.leaveFade,
    };

    if (typeof document === "undefined") return null;

    return createPortal(
        <div className={styles.overlay} role="dialog" aria-modal="true" aria-label={t("panorama.viewerTitle")}>
            <PanoramaViewerHeader
                hotelName={hotelName}
                sceneName={currentScene.name}
                onClose={onClose}
                onReturn={goBackWithFade}
                canReturn={canGoBack}
            />

            {/* Cảnh đang xem + (khi đang chuyển) cảnh vừa rời đi nằm đè lên. Key theo id cảnh nên cảnh cũ
                giữ nguyên khung 3D đã tải, chỉ đổi vai từ "đang xem" sang "đang rời đi". */}
            {(leavingScene ? [leavingScene, currentScene] : [currentScene]).map((scene) => {
                const isLeaving = scene === leavingScene;
                return (
                    <div
                        key={scene.id}
                        className={
                            isLeaving
                                ? `${styles.stage} ${styles.leaving} ${leaving?.phase === "out" ? LEAVE_CLASS[leaving.kind] : ""}`
                                : `${styles.stage} ${leaving?.phase === "out" && leaving.kind === "portal" ? styles.enterPortal : ""}`
                        }
                        onAnimationEnd={isLeaving ? () => setLeaving(null) : undefined}
                    >
                        <PanoramaCanvas
                            ref={isLeaving ? undefined : viewHandleRef}
                            imageUrl={scene.imageUrl}
                            initialView={isLeaving ? leaving?.view : carriedView}
                            hotspots={isLeaving || walking ? NO_HOTSPOTS : hotspots}
                            onReady={isLeaving ? undefined : handleSceneReady}
                        />
                    </div>
                );
            })}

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

        </div>,
        document.body
    );
}
