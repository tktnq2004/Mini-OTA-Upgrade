"use client";

import { useId, useState } from "react";
import { ArrowRightIcon, DoorIcon, InfoIcon } from "@phosphor-icons/react";
import { PeekCard, RoomPeekCard, usePeek } from "./HotspotPeek";
import { useReducedMotion } from "./useReducedMotion";
import type { ProjectedHotspot } from "./types";
import styles from "./HotspotOverlay.module.css";

interface HotspotOverlayProps {
    hotspots: ProjectedHotspot[];
    /** Lối đi bộ đang được trỏ tới qua sàn (PanoramaCanvas) — mũi tên của nó sáng lên. */
    activeWalkId?: string | null;
}

// Lớp DOM đè lên ảnh 360°. Viewer công khai chỉ có 2 thứ (docs/TOUR_360_NAVIGATION.md):
//  - WALK: chevron kiểu Street View nằm trên sàn quanh chân người xem (lối sau lưng thì ẩn);
//  - mọi thứ khác (thông tin, cửa phòng, ra hành lang, lên/xuống tầng...): MỘT kiểu điểm bấm có
//    nhãn, nằm đúng yaw/pitch đã gắn trong editor.
// Editor không truyền `kind`: giữ marker tròn cũ để chọn/kéo. Marker cố định màu (không theo token
// theme) vì luôn đè lên ảnh panorama bất kỳ.
export default function HotspotOverlay({ hotspots, activeWalkId }: HotspotOverlayProps) {
    return (
        <>
            {hotspots.map((hs) => {
                if (!hs.visible || hs.kind === "WALK") return null;
                return hs.kind ? <PointMarker key={hs.id} hotspot={hs} /> : <HotspotMarker key={hs.id} hotspot={hs} />;
            })}
            {hotspots.map((hs) =>
                hs.visible && hs.kind === "WALK" ? <FloorChevron key={hs.id} hotspot={hs} active={hs.id === activeWalkId} /> : null
            )}
        </>
    );
}

const at = (hs: ProjectedHotspot) => ({ left: hs.screenX, top: hs.screenY });

// Editor: marker tròn để chọn/kéo (thông tin = "i", chuyển cảnh = mũi tên).
function HotspotMarker({ hotspot }: { hotspot: ProjectedHotspot }) {
    const reducedMotion = useReducedMotion();
    const isInfo = hotspot.type === "INFO";
    const { isPeeking, peekHandlers } = usePeek(hotspot);

    return (
        <div className={hotspot.selected ? styles.wrapperSelected : styles.wrapper} style={at(hotspot)}>
            {isPeeking && <PeekCard hotspot={hotspot} />}

            <button
                type="button"
                className={styles.markerButton}
                data-hotspot-id={hotspot.id}
                onClick={hotspot.onPress}
                {...peekHandlers}
            >
                <span className={styles.markerAnchor}>
                    {!reducedMotion && <span className={isInfo ? styles.pulseRingInfo : styles.pulseRingNav} />}
                    <span className={isInfo ? styles.markerInfo : styles.markerNav}>
                        {isInfo ? <InfoIcon size={17} weight="bold" /> : <ArrowRightIcon size={20} weight="regular" />}
                    </span>
                </span>
                <span className={styles.labelChip}>{hotspot.name}</span>
            </button>
        </div>
    );
}

// Cầu thang 2D: một nét bậc thang dày, đầu và góc bo tròn, có đoạn sàn ở chân và đỉnh (theo mẫu user chọn).
function StairsGlyph({ size = 18 }: { size?: number; weight?: string }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M2 19.5h4.6v-4h3.8v-4h3.8v-4H18v-4h4" />
        </svg>
    );
}

// Viewer công khai: MỘT kiểu điểm bấm cho mọi thứ không phải đi bộ — thông tin, cửa phòng, ra hành
// lang, lên/xuống tầng (thang máy hay cầu thang), nhà hàng, ban công... Cùng vòng tròn kính mờ + nhãn
// như hotspot "i"; chỉ 3 biểu tượng (i / cầu thang / cánh cửa). Rê chuột: cửa phòng hiện thẻ ảnh +
// hạng + giá, lối khác hiện ảnh xem trước nơi đến.
function PointMarker({ hotspot }: { hotspot: ProjectedHotspot }) {
    const reducedMotion = useReducedMotion();
    const { isPeeking, peekHandlers } = usePeek(hotspot);
    // "i" cho thông tin, cầu thang cho lối lên/xuống tầng (thang máy hay thang bộ đều vậy), cánh cửa cho
    // mọi lối khác (vào phòng, ra hành lang, nhà hàng, ban công...).
    const Icon = hotspot.kind === "INFO" ? InfoIcon : hotspot.floorChange ? StairsGlyph : DoorIcon;
    return (
        <div className={styles.wrapper} style={at(hotspot)}>
            {isPeeking && (hotspot.kind === "DOOR" ? <RoomPeekCard hotspot={hotspot} /> : <PeekCard hotspot={hotspot} />)}
            <button
                type="button"
                className={styles.markerButton}
                data-hotspot-id={hotspot.id}
                data-point-kind={hotspot.kind}
                aria-label={hotspot.name}
                onClick={hotspot.onPress}
                {...peekHandlers}
            >
                <span className={styles.markerAnchor}>
                    {!reducedMotion && <span className={styles.pulseRingInfo} />}
                    <span className={styles.markerInfo}>
                        <Icon size={17} weight={hotspot.kind === "INFO" ? "bold" : "regular"} />
                    </span>
                </span>
                <span className={styles.labelChip}>{hotspot.name}</span>
            </button>
        </div>
    );
}

// Chevron đi bộ kiểu Street View: đa giác nằm trên mặt sàn, đã chiếu phối cảnh (projectHotspot).
// Sáng lên + hiện tên nơi đến khi trỏ vào nó, hoặc khi con trỏ trên sàn đang chọn lối này.
function FloorChevron({ hotspot, active }: { hotspot: ProjectedHotspot; active: boolean }) {
    const [hover, setHover] = useState(false);
    const gradId = useId().replace(/:/g, "");
    const points = hotspot.floorPoints ?? [];
    if (points.length === 0) return null;
    const lit = active || hover;
    const cx = points.reduce((s, p) => s + p[0], 0) / points.length;
    const top = Math.min(...points.map((p) => p[1]));
    const bottom = Math.max(...points.map((p) => p[1]));
    return (
        <>
            <svg className={lit ? styles.floorLayerLit : styles.floorLayer}>
                {/* Đổ màu theo chiều sâu: đầu xa trắng ngà, phần gần chân xám nhạt — trông như nằm trên sàn. */}
                <defs>
                    <linearGradient id={gradId} gradientUnits="userSpaceOnUse" x1="0" y1={top} x2="0" y2={bottom}>
                        <stop offset="0" stopColor="#ffffff" />
                        <stop offset="1" stopColor={lit ? "#ffffff" : "#dfe3e8"} />
                    </linearGradient>
                </defs>
                <polygon
                    points={points.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")}
                    fill={`url(#${gradId})`}
                    stroke={`url(#${gradId})`}
                    className={lit ? styles.chevronLit : styles.chevron}
                    data-hotspot-id={hotspot.id}
                    data-ground-arrow
                    data-overlay-ui
                    role="button"
                    tabIndex={0}
                    aria-label={hotspot.name}
                    onClick={hotspot.onPress}
                    onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            hotspot.onPress();
                        }
                    }}
                    onMouseEnter={() => setHover(true)}
                    onMouseLeave={() => setHover(false)}
                />
            </svg>
            {hover && (
                <span className={styles.chevronLabel} style={{ left: cx, top: top - 10 }}>
                    {hotspot.name}
                </span>
            )}
        </>
    );
}
