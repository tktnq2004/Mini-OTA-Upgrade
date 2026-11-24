"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { WarningIcon } from "@phosphor-icons/react";
import { normalizeYaw, pickToYawPitch } from "@/lib/tour/geometry";
import { usePanoramaScene } from "./usePanoramaScene";
import { DEFAULT_FOV, MAX_FOV, MIN_FOV } from "./usePanoramaControls";
import HotspotOverlay from "./HotspotOverlay";
import { CHEVRON, circle, floorDistance, onFloor, projectShape } from "@/lib/tour/floor";
import type { HotspotItem, PanoramaView } from "./types";
import type { WalkRequest } from "./usePanoramaScene";
import styles from "./PanoramaCanvas.module.css";

// Kéo quá ngưỡng này (px) giữa pointerdown và pointerup thì coi là xoay góc
// nhìn / kéo hotspot, không phải một cú bấm.
const CLICK_MOVE_TOLERANCE_PX = 5;
// Bấm lên sàn: đi tới điểm WALK lệch hướng con trỏ tối đa chừng này độ (theo yaw).
const WALK_MAX_YAW_DIFF = 30;
// Con trỏ phải nằm dưới đường chân trời ít nhất chừng này độ mới tính là đang trỏ xuống sàn.
const WALK_MIN_DOWN_PITCH = 3;
// Phần tử nổi trên ảnh: bấm/kéo trên chúng không được coi là bấm lên ảnh (cùng luật ở usePanoramaControls).
const OVERLAY_UI_SELECTOR = "button, a, [data-overlay-ui]";

/** Điều khiển góc nhìn từ bên ngoài (editor): zoom, đặt lại, đọc góc hiện tại. */
export interface PanoramaViewHandle {
    /** Cộng `deltaFov` độ vào FOV (âm = phóng to). Tự chặn trong khoảng cho phép. */
    zoom: (deltaFov: number) => void;
    reset: () => void;
    getView: () => PanoramaView;
    /** Xoay/zoom mượt tới góc nhìn này trong `ms` mili giây. `easing`: "out" chậm dần (mặc định),
     *  "inOut" nhanh dần rồi chậm lại (tiến tới như bước đi). */
    flyTo: (view: PanoramaView, ms: number, easing?: "out" | "inOut") => Promise<void>;
    /** Viewer (đi bộ kiểu Street View): trượt từ chỗ chụp này sang chỗ chụp của ảnh `req.targetUrl`,
     *  giữ nguyên hướng nhìn. Xong thì giữ khung cuối (đứng ở nơi đến). false = không tải được ảnh nơi đến. */
    walk: (req: WalkRequest) => Promise<boolean>;
}

export interface PanoramaPoint {
    yaw: number;
    pitch: number;
}

interface PanoramaCanvasProps {
    imageUrl: string;
    hotspots: HotspotItem[];
    onReady?: () => void;
    /** Góc nhìn lúc mở ảnh (viewer giữ hướng khi đổi cảnh); bỏ trống = yaw 0. */
    initialView?: PanoramaView;
    /** Editor: bấm (không kéo) lên ảnh -> trả yaw/pitch của điểm đó trên mặt cầu. */
    onPick?: (yaw: number, pitch: number) => void;
    /** Editor: xoay camera tới góc này; đổi `key` để xoay lại đúng cùng góc lần nữa. */
    lookAt?: { yaw: number; pitch: number; key: number };
    /** Con trỏ dạng ngắm khi đang chờ người dùng bấm đặt điểm. */
    crosshair?: boolean;
    /** Editor: nhận điều khiển góc nhìn (zoom/đặt lại/đọc góc). */
    ref?: React.Ref<PanoramaViewHandle>;
    /** Editor: toạ độ yaw/pitch dưới con trỏ (null khi con trỏ rời ảnh). */
    onHover?: (point: PanoramaPoint | null) => void;
    /** Editor: cho phép kéo marker hotspot tới vị trí mới; gọi liên tục khi kéo. */
    onMoveHotspot?: (id: string, yaw: number, pitch: number) => void;
    /** Editor: hiện "đường sàn" nét đứt ở góc này (độ). */
    guidePitch?: number;
}

// Port của PanoramaViewer.tsx (bản React Native, bọc GLView) — container div
// đóng vai trò GLView, WebGLRenderer tự chèn <canvas> thật vào bên trong qua
// usePanoramaScene. Lớp overlay hotspot vẫn là DOM thường đè lên trên, không
// phải object 3D trong scene, giữ đúng nguyên tắc tách render khỏi UI của bản gốc.
// Các prop của editor (onPick, ref, onHover, onMoveHotspot...) đều tuỳ chọn:
// viewer công khai không truyền thì hành vi y như cũ.
export default function PanoramaCanvas({
    imageUrl,
    hotspots,
    onReady,
    initialView,
    onPick,
    lookAt,
    crosshair,
    ref,
    onHover,
    onMoveHotspot,
    guidePitch,
}: PanoramaCanvasProps) {
    const { containerRef, projectedHotspots, guideLine, loadError, isReady, lonRef, latRef, fovRef, startWalk } = usePanoramaScene({
        imageUrl,
        hotspots,
        initialView,
        guidePitch,
    });

    useImperativeHandle(
        ref,
        () => ({
            zoom: (deltaFov) => {
                fovRef.current = Math.max(MIN_FOV, Math.min(MAX_FOV, fovRef.current + deltaFov));
            },
            reset: () => {
                lonRef.current = 0;
                latRef.current = 0;
                fovRef.current = DEFAULT_FOV;
            },
            getView: () => ({ yaw: normalizeYaw(lonRef.current), pitch: latRef.current, fov: fovRef.current }),
            flyTo: (view, ms, easing = "out") =>
                new Promise<void>((resolve) => {
                    const from = { lon: lonRef.current, lat: latRef.current, fov: fovRef.current };
                    const dLon = normalizeYaw(view.yaw - from.lon);
                    const start = performance.now();
                    const step = (now: number) => {
                        const k = Math.min(1, (now - start) / ms);
                        const e = easing === "inOut" ? (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2) : 1 - (1 - k) ** 3;
                        lonRef.current = from.lon + dLon * e;
                        latRef.current = from.lat + (view.pitch - from.lat) * e;
                        fovRef.current = from.fov + (view.fov - from.fov) * e;
                        if (k < 1) requestAnimationFrame(step);
                        else resolve();
                    };
                    requestAnimationFrame(step);
                }),
            walk: startWalk,
        }),
        [lonRef, latRef, fovRef, startWalk]
    );

    useEffect(() => {
        if (isReady) onReady?.();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isReady]);

    useEffect(() => {
        if (!lookAt) return;
        lonRef.current = lookAt.yaw;
        latRef.current = Math.max(-85, Math.min(85, lookAt.pitch));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [lookAt?.key]);

    // Điểm (px màn hình) -> yaw/pitch trên mặt cầu, theo góc nhìn hiện tại.
    const pickAt = useCallback(
        (clientX: number, clientY: number): PanoramaPoint | null => {
            const el = containerRef.current;
            if (!el) return null;
            const rect = el.getBoundingClientRect();
            return pickToYawPitch({
                lon: lonRef.current,
                lat: latRef.current,
                fov: fovRef.current,
                width: rect.width,
                height: rect.height,
                x: clientX - rect.left,
                y: clientY - rect.top,
            });
        },
        [containerRef, lonRef, latRef, fovRef]
    );

    useEffect(() => {
        const el = containerRef.current;
        if (!el || !onPick) return;

        let down: { x: number; y: number } | null = null;

        const handleDown = (e: PointerEvent) => {
            // Bấm trúng nút hotspot thì để nút tự xử lý, không coi là đặt điểm mới.
            down = (e.target as HTMLElement).closest(OVERLAY_UI_SELECTOR) ? null : { x: e.clientX, y: e.clientY };
        };
        const handleUp = (e: PointerEvent) => {
            if (!down) return;
            const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
            down = null;
            if (moved > CLICK_MOVE_TOLERANCE_PX) return;

            const point = pickAt(e.clientX, e.clientY);
            if (point) onPick(point.yaw, point.pitch);
        };

        el.addEventListener("pointerdown", handleDown);
        el.addEventListener("pointerup", handleUp);
        return () => {
            el.removeEventListener("pointerdown", handleDown);
            el.removeEventListener("pointerup", handleUp);
        };
    }, [containerRef, onPick, pickAt]);

    // Toạ độ dưới con trỏ — gộp theo khung hình để không bắn sự kiện quá dày.
    useEffect(() => {
        const el = containerRef.current;
        if (!el || !onHover) return;

        let frame = 0;
        let last: { x: number; y: number } | null = null;

        const handleMove = (e: PointerEvent) => {
            last = { x: e.clientX, y: e.clientY };
            if (frame) return;
            frame = requestAnimationFrame(() => {
                frame = 0;
                if (last) onHover(pickAt(last.x, last.y));
            });
        };
        const handleLeave = () => {
            last = null;
            onHover(null);
        };

        el.addEventListener("pointermove", handleMove);
        el.addEventListener("pointerleave", handleLeave);
        return () => {
            if (frame) cancelAnimationFrame(frame);
            el.removeEventListener("pointermove", handleMove);
            el.removeEventListener("pointerleave", handleLeave);
        };
    }, [containerRef, onHover, pickAt]);

    // Viewer: bấm lên sàn để đi (như Street View). Rê chuột xuống sàn -> tìm lối WALK gần hướng con
    // trỏ nhất, có thì hiện elip dưới con trỏ và chevron của lối đó sáng lên; bấm (không kéo) thì đi. Chạm
    // trên điện thoại theo cùng luật (không có bước rê). Editor không có hotspot WALK nên không chạy.
    const walkTargetsRef = useRef<HotspotItem[]>([]);
    useEffect(() => {
        walkTargetsRef.current = hotspots.filter((h) => h.kind === "WALK");
    }, [hotspots]);
    const hasWalk = hotspots.some((h) => h.kind === "WALK");
    const [walkHover, setWalkHover] = useState<{
        id: string;
        name: string;
        ring: [number, number][];
        arrow: [number, number][];
    } | null>(null);

    useEffect(() => {
        const el = containerRef.current;
        if (!el || !hasWalk) return;

        const findWalk = (clientX: number, clientY: number) => {
            const point = pickAt(clientX, clientY);
            if (!point || point.pitch > -WALK_MIN_DOWN_PITCH) return null;
            let best: { item: HotspotItem; diff: number } | null = null;
            for (const item of walkTargetsRef.current) {
                const [x, , z] = item.position;
                const yaw = (Math.atan2(z, x) * 180) / Math.PI;
                const diff = Math.abs(normalizeYaw(point.yaw - yaw));
                if (diff <= WALK_MAX_YAW_DIFF && (!best || diff < best.diff)) best = { item, diff };
            }
            return best ? { item: best.item, point } : null;
        };

        let frame = 0;
        let last: PointerEvent | null = null;
        let down: { x: number; y: number } | null = null;

        const handleMove = (e: PointerEvent) => {
            if (e.pointerType !== "mouse") return;
            last = e;
            if (frame) return;
            frame = requestAnimationFrame(() => {
                frame = 0;
                const ev = last;
                if (!ev) return;
                const onUi = (ev.target as HTMLElement).closest(OVERLAY_UI_SELECTOR);
                const hit = ev.buttons === 0 && !onUi ? findWalk(ev.clientX, ev.clientY) : null;
                if (!hit) {
                    setWalkHover(null);
                    return;
                }
                // Con trỏ kiểu Street View: vòng tròn nằm trên sàn ngay dưới con trỏ, mũi tên bên trong chỉ
                // hướng của lối sẽ đi. Kích thước thật trên sàn nên ở xa nhỏ, ở gần to.
                const rect = el.getBoundingClientRect();
                const cam = { lon: lonRef.current, lat: latRef.current, fov: fovRef.current, width: rect.width, height: rect.height };
                const [tx, , tz] = hit.item.position;
                const heading = (Math.atan2(tz, tx) * 180) / Math.PI;
                const dist = Math.min(12, floorDistance(hit.point.pitch));
                const ring = projectShape(onFloor(circle(40), hit.point.yaw, dist, heading, 0.6), cam);
                const arrow = projectShape(onFloor(CHEVRON, hit.point.yaw, dist, heading, 0.34), cam);
                setWalkHover(ring && arrow ? { id: hit.item.id, name: hit.item.name, ring, arrow } : null);
            });
        };
        const handleLeave = () => {
            last = null;
            setWalkHover(null);
        };
        const handleDown = (e: PointerEvent) => {
            down = (e.target as HTMLElement).closest(OVERLAY_UI_SELECTOR) ? null : { x: e.clientX, y: e.clientY };
        };
        const handleUp = (e: PointerEvent) => {
            if (!down) return;
            const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
            down = null;
            if (moved > CLICK_MOVE_TOLERANCE_PX) return;
            const hit = findWalk(e.clientX, e.clientY);
            if (!hit) return;
            setWalkHover(null);
            hit.item.onPress();
        };

        el.addEventListener("pointermove", handleMove);
        el.addEventListener("pointerleave", handleLeave);
        el.addEventListener("pointerdown", handleDown);
        el.addEventListener("pointerup", handleUp);
        return () => {
            if (frame) cancelAnimationFrame(frame);
            el.removeEventListener("pointermove", handleMove);
            el.removeEventListener("pointerleave", handleLeave);
            el.removeEventListener("pointerdown", handleDown);
            el.removeEventListener("pointerup", handleUp);
        };
    }, [containerRef, hasWalk, pickAt, lonRef, latRef, fovRef]);

    // Kéo marker hotspot: pointerdown trên marker (data-hotspot-id) rồi di chuyển quá
    // ngưỡng thì bắt đầu kéo; pointermove/up nghe trên window để kéo ra ngoài marker vẫn
    // mượt. Kéo xong nuốt cú click sinh ra sau pointerup để không bị coi là "chọn hotspot".
    // Điều khiển xoay không tranh chấp: nó bỏ qua pointerdown bắt đầu trên nút.
    useEffect(() => {
        const el = containerRef.current;
        if (!el || !onMoveHotspot) return;

        let drag: { id: string; x: number; y: number; active: boolean } | null = null;

        const handleDown = (e: PointerEvent) => {
            const marker = (e.target as HTMLElement).closest<HTMLElement>("[data-hotspot-id]");
            if (!marker || e.button !== 0) return;
            drag = { id: marker.dataset.hotspotId as string, x: e.clientX, y: e.clientY, active: false };
        };
        const handleMove = (e: PointerEvent) => {
            if (!drag) return;
            if (!drag.active) {
                if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) <= CLICK_MOVE_TOLERANCE_PX) return;
                drag.active = true;
                el.setAttribute("data-dragging", "");
            }
            const point = pickAt(e.clientX, e.clientY);
            if (point) onMoveHotspot(drag.id, point.yaw, point.pitch);
        };
        const handleUp = () => {
            if (drag?.active) {
                const swallow = (ev: Event) => {
                    ev.stopPropagation();
                    ev.preventDefault();
                };
                el.addEventListener("click", swallow, { capture: true, once: true });
                window.setTimeout(() => el.removeEventListener("click", swallow, true), 0);
            }
            el.removeAttribute("data-dragging");
            drag = null;
        };

        el.addEventListener("pointerdown", handleDown);
        window.addEventListener("pointermove", handleMove);
        window.addEventListener("pointerup", handleUp);
        window.addEventListener("pointercancel", handleUp);
        return () => {
            el.removeEventListener("pointerdown", handleDown);
            window.removeEventListener("pointermove", handleMove);
            window.removeEventListener("pointerup", handleUp);
            window.removeEventListener("pointercancel", handleUp);
            el.removeAttribute("data-dragging");
        };
    }, [containerRef, onMoveHotspot, pickAt]);

    return (
        <div
            ref={containerRef}
            className={styles.container}
            style={crosshair ? { cursor: "crosshair" } : walkHover ? { cursor: "pointer" } : undefined}
            data-editing={onMoveHotspot ? "" : undefined}
        >
            {walkHover && (
                <svg className={styles.walkCursor} aria-hidden>
                    <polygon className={styles.walkRing} points={toPoints(walkHover.ring)} />
                    <polygon className={styles.walkArrow} points={toPoints(walkHover.arrow)} />
                </svg>
            )}
            {walkHover && (
                <span
                    className={styles.walkLabel}
                    style={{
                        left: walkHover.ring.reduce((s, p) => s + p[0], 0) / walkHover.ring.length,
                        top: Math.max(...walkHover.ring.map((p) => p[1])) + 8,
                    }}
                >
                    {walkHover.name}
                </span>
            )}

            {guideLine.length > 0 && (
                <svg className={styles.guide} aria-hidden>
                    {guideLine.map((seg, i) => (
                        <polyline key={i} points={toPoints(seg)} />
                    ))}
                </svg>
            )}
            <HotspotOverlay hotspots={projectedHotspots} activeWalkId={walkHover?.id ?? null} />

            {loadError && (
                <div className={styles.errorOverlay}>
                    <WarningIcon size={32} weight="light" />
                    <p>{loadError}</p>
                </div>
            )}
        </div>
    );
}

const toPoints = (pts: [number, number][]) => pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
