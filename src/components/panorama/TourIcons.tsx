"use client";

import { DoorIcon, InfoIcon } from "@phosphor-icons/react";

// Biểu tượng của tour 360°, dùng chung cho viewer và editor để hai nơi luôn giống nhau.

// Cầu thang 2D: một nét bậc thang dày, đầu và góc bo tròn, có đoạn sàn ở chân và đỉnh (theo mẫu user chọn).
export function StairsGlyph({ size = 18 }: { size?: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M2 19.5h4.6v-4h3.8v-4h3.8v-4H18v-4h4" />
        </svg>
    );
}

// Lối đi bộ (editor đánh dấu điểm gắn): chevron hướng lên, cùng dáng chevron trên sàn của viewer.
export function WalkGlyph({ size = 18 }: { size?: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4.5 16.5 12 9l7.5 7.5" />
        </svg>
    );
}

export type TourIconKind = "INFO" | "WALK" | "DOOR" | "EXIT" | "LINK";

// Một hotspot vẽ bằng biểu tượng nào: "i" cho thông tin, chevron cho lối đi bộ, cầu thang cho lối lên/xuống
// tầng, cánh cửa cho mọi lối khác (vào phòng, ra hành lang, nhà hàng, ban công...).
export function TourKindIcon({ kind, floorChange, size = 17 }: { kind?: TourIconKind; floorChange?: boolean; size?: number }) {
    if (kind === "INFO") return <InfoIcon size={size} weight="bold" />;
    if (kind === "WALK") return <WalkGlyph size={size} />;
    if (floorChange) return <StairsGlyph size={size + 1} />;
    return <DoorIcon size={size} weight="regular" />;
}
