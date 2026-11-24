"use client";

import type { PanoSampler } from "@/lib/tour/walkProxy";

// Bản thu nhỏ của panorama để dò khối phòng cho bước đi (lib/tour/walkProxy.ts) — chỉ cần màu thô.
// Ảnh tải với crossOrigin="anonymous" (cùng chế độ CORS với three.js) để đọc được điểm ảnh và
// dùng lại cache trình duyệt; xem bẫy CORS R2 trong docs.
const WIDTH = 512;
const HEIGHT = 256;
const cache = new Map<string, Promise<PanoSampler | null>>();

function load(url: string): Promise<PanoSampler | null> {
    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.decoding = "async";
        img.onload = () => {
            try {
                const canvas = document.createElement("canvas");
                canvas.width = WIDTH;
                canvas.height = HEIGHT;
                const ctx = canvas.getContext("2d", { willReadFrequently: true });
                if (!ctx) return resolve(null);
                ctx.drawImage(img, 0, 0, WIDTH, HEIGHT);
                const data = ctx.getImageData(0, 0, WIDTH, HEIGHT).data;
                resolve(([x, y, z]) => {
                    const yaw = Math.atan2(z, x) / (2 * Math.PI);
                    const col = Math.floor((yaw - Math.floor(yaw)) * WIDTH) % WIDTH;
                    const pitch = Math.atan2(y, Math.hypot(x, z));
                    const row = Math.min(HEIGHT - 1, Math.max(0, Math.floor((0.5 - pitch / Math.PI) * HEIGHT)));
                    const i = (row * WIDTH + col) * 4;
                    return [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];
                });
            } catch {
                resolve(null); // canvas bị "bẩn" (thiếu CORS) — bỏ qua, dùng khối mặc định
            }
        };
        img.onerror = () => resolve(null);
        img.src = url;
    });
}

/** Trình lấy màu theo hướng của panorama (đã thu nhỏ), dùng chung giữa các lần gọi. null = không đọc được. */
export function panoSampler(url: string): Promise<PanoSampler | null> {
    let p = cache.get(url);
    if (!p) {
        p = load(url);
        cache.set(url, p);
    }
    return p;
}
