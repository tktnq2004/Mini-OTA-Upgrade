"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { usePanoramaControls } from "./usePanoramaControls";
import { projectHotspots } from "./projectHotspot";
import { projectPoint } from "@/lib/tour/floor";
import { yawPitchToVector } from "@/lib/tour/geometry";
import { walkAxes, type WalkBox, type WalkStep } from "@/lib/tour/walkProxy";
import type { HotspotItem, PanoramaView, ProjectedHotspot } from "./types";

const SPHERE_RADIUS = 500;
// Ảnh nơi đến không tải xong trong chừng này thì bỏ bước trượt (nơi gọi tự chuyển cảnh kiểu khác).
const WALK_LOAD_TIMEOUT_MS = 1500;

/** Một bước đi kiểu Street View: ảnh nơi đến + vị trí của nó so với ảnh này + khối phòng xấp xỉ. */
export interface WalkRequest {
    targetUrl: string;
    step: WalkStep;
    box: WalkBox;
    ms: number;
}

// Bước đi (docs/TOUR_360_NAVIGATION.md mục 2.5, lib/tour/walkProxy.ts): vẽ 1 tấm phủ kín màn hình;
// mỗi điểm ảnh bắn tia từ camera (đang đi từ chỗ chụp A sang B) tới khối phòng xấp xỉ, rồi lấy màu
// của điểm chạm trong ảnh A (nhìn từ A) và ảnh B (nhìn từ B, quy về hệ yaw của B), hoà theo mixB.
// Hai ảnh dán lên cùng một khối nên không gian A trượt liền sang không gian B.
const walkShader = {
    vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, 0.0, 1.0);
        }
    `,
    fragmentShader: /* glsl */ `
        uniform sampler2D texA;
        uniform sampler2D texB;
        uniform vec3 camPos;
        uniform vec3 fwd;
        uniform vec3 right;
        uniform vec3 up;
        uniform vec2 tanHalf;
        uniform vec3 axisU;
        uniform vec3 axisW;
        uniform float dist;
        uniform vec4 box; // trái, phải, trần, đầu trước
        uniform float back;
        uniform float yawOffset;
        uniform float mixB;
        varying vec2 vUv;
        const float PI = 3.141592653589793;

        vec2 equirect(vec3 d) {
            d = normalize(d);
            return vec2(fract(atan(d.z, d.x) / (2.0 * PI)), 0.5 + asin(clamp(d.y, -1.0, 1.0)) / PI);
        }

        float slab(float o, float d, float lo, float hi) {
            if (d > 1e-5) return (hi - o) / d;
            if (d < -1e-5) return (lo - o) / d;
            return 1e9;
        }

        void main() {
            vec2 ndc = vUv * 2.0 - 1.0;
            vec3 dir = normalize(fwd + ndc.x * tanHalf.x * right + ndc.y * tanHalf.y * up);
            float t = slab(camPos.y, dir.y, -1.0, box.z);
            t = min(t, slab(dot(camPos, axisW), dot(dir, axisW), -box.x, box.y));
            t = min(t, slab(dot(camPos, axisU), dot(dir, axisU), -back, dist + box.w));
            vec3 p = camPos + dir * t;
            vec4 ca = texture2D(texA, equirect(p));
            vec3 q = p - axisU * dist;
            float c = cos(yawOffset);
            float s = sin(yawOffset);
            vec4 cb = texture2D(texB, equirect(vec3(q.x * c - q.z * s, q.y, q.x * s + q.z * c)));
            gl_FragColor = mix(ca, cb, mixB);
            #include <colorspace_fragment>
        }
    `,
};

const smoothstep = (a: number, b: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
};

function preparePanoramaTexture(texture: THREE.Texture) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
}

interface UsePanoramaSceneParams {
    imageUrl: string;
    hotspots: HotspotItem[];
    /** Góc nhìn lúc mở ảnh (giữ hướng khi đổi cảnh); bỏ trống = yaw 0. */
    initialView?: PanoramaView;
    /** Editor: vẽ đường ngang ở góc ngẩng/cúi này (độ) — "đường sàn" phân biệt lối đi bộ với điểm bấm. */
    guidePitch?: number;
}

// Port của usePanoramaScene.ts (bản React Native, dùng expo-gl + expo-three)
// sang WebGLRenderer thường của three.js. Không còn cần cơ chế resolve asset
// (Asset.downloadAsync) hay đồng bộ kích thước GL surface thủ công
// (useGLViewportSync) — canvas DOM tự báo kích thước qua ResizeObserver, và
// TextureLoader nhận thẳng URL string thay vì asset đã resolve.
//
// Toàn bộ scene được dựng lại từ đầu mỗi khi imageUrl đổi (thay vì chỉ đổi
// texture) — giữ đúng chiến lược "remount sạch" của bản gốc, tránh các lỗi
// tinh vi khi hoán texture trên renderer đang chạy.
export function usePanoramaScene({ imageUrl, hotspots, initialView, guidePitch }: UsePanoramaSceneParams) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const { lonRef, latRef, fovRef } = usePanoramaControls(containerRef, initialView);

    const [projectedHotspots, setProjectedHotspots] = useState<ProjectedHotspot[]>([]);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [isReady, setIsReady] = useState(false);

    // Đọc hotspots mới nhất trong vòng lặp render mà không phải liệt kê nó
    // vào dependency của effect chính bên dưới — effect đó chỉ nên chạy lại
    // khi đổi ẢNH (remount scene), không phải mỗi khi mảng hotspots đổi
    // reference (vd. do component cha re-render vì lý do khác).
    const hotspotsRef = useRef(hotspots);
    useEffect(() => {
        hotspotsRef.current = hotspots;
    }, [hotspots]);

    // Đường sàn (editor): các đoạn polyline px màn hình, tính lại mỗi khung hình theo góc nhìn.
    const [guideLine, setGuideLine] = useState<[number, number][][]>([]);
    const guidePitchRef = useRef(guidePitch);
    useEffect(() => {
        guidePitchRef.current = guidePitch;
    }, [guidePitch]);

    // Bước đi đang chờ/đang chạy (viewer). Vòng lặp render đọc; xong bước thì giữ nguyên khung cuối
    // (đứng ở B, đúng hướng nhìn) cho tới khi cảnh mới thay chỗ — nhờ vậy lúc đổi cảnh không thấy gì.
    const walkRequestRef = useRef<{ req: WalkRequest; resolve: (walked: boolean) => void } | null>(null);
    const startWalk = useCallback(
        (req: WalkRequest) =>
            new Promise<boolean>((resolve) => {
                walkRequestRef.current?.resolve(false);
                walkRequestRef.current = { req, resolve };
            }),
        []
    );

    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        let disposed = false;
        let animationFrameId: number | null = null;
        let hasSignaledReady = false;
        let hadHotspots = false;
        let hadGuide = false;

        setLoadError(null);
        setIsReady(false);

        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(fovRef.current, 1, 0.1, 1000);
        camera.position.set(0, 0, 0);

        const applySize = () => {
            const w = container.clientWidth;
            const h = container.clientHeight;
            if (w === 0 || h === 0) return;
            renderer.setSize(w, h);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
        };
        applySize();

        const resizeObserver = new ResizeObserver(applySize);
        resizeObserver.observe(container);

        const geometry = new THREE.SphereGeometry(SPHERE_RADIUS, 60, 40);
        geometry.scale(-1, 1, 1);
        let sphere: THREE.Mesh | null = null;

        new THREE.TextureLoader().load(
            imageUrl,
            (texture) => {
                if (disposed) {
                    texture.dispose();
                    return;
                }

                // GL không tự báo lỗi khi ảnh vượt giới hạn texture của GPU — texture
                // chỉ âm thầm "incomplete" (đen/méo) mà không ném exception nào. Chủ
                // động so sánh kích thước thật của ảnh với giới hạn GPU và tự báo lỗi
                // rõ ràng, thay vì để hiện tượng lạ không rõ nguyên nhân.
                const maxTextureSize = renderer.capabilities.maxTextureSize;
                const imgWidth = texture.image?.width ?? 0;
                const imgHeight = texture.image?.height ?? 0;
                if (imgWidth > maxTextureSize || imgHeight > maxTextureSize) {
                    setLoadError(
                        `Ảnh panorama ${imgWidth}x${imgHeight} vượt quá kích thước texture tối đa (${maxTextureSize}) mà GPU này hỗ trợ.`
                    );
                    return;
                }

                preparePanoramaTexture(texture);
                const material = new THREE.MeshBasicMaterial({ map: texture });
                sphere = new THREE.Mesh(geometry, material);
                scene.add(sphere);
            },
            undefined,
            () => {
                if (disposed) return;
                setLoadError("Không thể tải ảnh panorama này.");
                // Ảnh lỗi vẫn phải báo "sẵn sàng" để màn chuyển cảnh không kẹt chờ mãi.
                setIsReady(true);
            }
        );

        const targetVector = new THREE.Vector3();

        // ---------- Bước đi ----------
        const walkMaterial = new THREE.ShaderMaterial({
            uniforms: {
                texA: { value: null },
                texB: { value: null },
                camPos: { value: new THREE.Vector3() },
                fwd: { value: new THREE.Vector3() },
                right: { value: new THREE.Vector3() },
                up: { value: new THREE.Vector3() },
                tanHalf: { value: new THREE.Vector2() },
                axisU: { value: new THREE.Vector3() },
                axisW: { value: new THREE.Vector3() },
                dist: { value: 1 },
                box: { value: new THREE.Vector4() },
                back: { value: 1 },
                yawOffset: { value: 0 },
                mixB: { value: 0 },
            },
            vertexShader: walkShader.vertexShader,
            fragmentShader: walkShader.fragmentShader,
            depthTest: false,
            depthWrite: false,
        });
        const walkQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), walkMaterial);
        walkQuad.frustumCulled = false;
        const walkScene = new THREE.Scene();
        walkScene.add(walkQuad);
        const walkCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        const worldUp = new THREE.Vector3(0, 1, 0);

        let walk: {
            request: NonNullable<typeof walkRequestRef.current>;
            texture: THREE.Texture | null;
            startedAt: number | null;
            done: boolean;
        } | null = null;

        const finishWalkRequest = (walked: boolean) => {
            if (!walk || walk.done) return;
            walk.done = true;
            walk.request.resolve(walked);
            if (walkRequestRef.current === walk.request) walkRequestRef.current = null;
        };

        const beginWalk = (request: NonNullable<typeof walkRequestRef.current>) => {
            walk?.texture?.dispose();
            const current = { request, texture: null as THREE.Texture | null, startedAt: null as number | null, done: false };
            walk = current;
            const timer = setTimeout(() => {
                if (walk === current && !current.texture) {
                    finishWalkRequest(false);
                    walk = null;
                }
            }, WALK_LOAD_TIMEOUT_MS);
            new THREE.TextureLoader().load(
                request.req.targetUrl,
                (texture) => {
                    clearTimeout(timer);
                    if (disposed || walk !== current) {
                        texture.dispose();
                        return;
                    }
                    preparePanoramaTexture(texture);
                    current.texture = texture;
                },
                undefined,
                () => {
                    clearTimeout(timer);
                    if (walk === current) {
                        finishWalkRequest(false);
                        walk = null;
                    }
                }
            );
        };

        // Vẽ bước đi ở tiến độ hiện tại. Trả false khi chưa vẽ được (ảnh nơi đến chưa tải xong).
        const renderWalk = (): boolean => {
            if (!walk || !walk.texture || !sphere) return false;
            const now = performance.now();
            if (walk.startedAt === null) walk.startedAt = now;
            const { step, box, ms } = walk.request.req;
            const k = Math.min(1, (now - walk.startedAt) / ms);
            const e = k * k * (3 - 2 * k);
            const { u, w } = walkAxes(step.travelYaw);
            const uni = walkMaterial.uniforms;
            uni.texA.value = (sphere.material as THREE.MeshBasicMaterial).map;
            uni.texB.value = walk.texture;
            uni.camPos.value.set(u[0] * step.distance * e, 0, u[2] * step.distance * e);
            const fwd = uni.fwd.value as THREE.Vector3;
            fwd.fromArray(yawPitchToVector(lonRef.current, latRef.current));
            (uni.right.value as THREE.Vector3).crossVectors(fwd, worldUp).normalize();
            (uni.up.value as THREE.Vector3).crossVectors(uni.right.value, fwd);
            const tanY = Math.tan(THREE.MathUtils.degToRad(fovRef.current / 2));
            uni.tanHalf.value.set(tanY * camera.aspect, tanY);
            uni.axisU.value.fromArray(u);
            uni.axisW.value.fromArray(w);
            uni.dist.value = step.distance;
            uni.box.value.set(box.left, box.right, box.ceiling, box.front);
            uni.back.value = box.back;
            uni.yawOffset.value = THREE.MathUtils.degToRad(step.yawOffset);
            uni.mixB.value = smoothstep(0.3, 0.75, k);
            renderer.render(walkScene, walkCamera);
            if (k >= 1) finishWalkRequest(true);
            return true;
        };

        const render = () => {
            animationFrameId = requestAnimationFrame(render);

            if (camera.fov !== fovRef.current) {
                camera.fov = fovRef.current;
                camera.updateProjectionMatrix();
            }

            const phi = THREE.MathUtils.degToRad(90 - latRef.current);
            const theta = THREE.MathUtils.degToRad(lonRef.current);

            targetVector.x = SPHERE_RADIUS * Math.sin(phi) * Math.cos(theta);
            targetVector.y = SPHERE_RADIUS * Math.cos(phi);
            targetVector.z = SPHERE_RADIUS * Math.sin(phi) * Math.sin(theta);

            camera.lookAt(targetVector);
            camera.updateMatrixWorld();

            // Danh sách vừa bị làm rỗng (cảnh chuyển sang vai "đang rời đi") thì xoá lớp hotspot 1 lần.
            if (hotspotsRef.current.length === 0) {
                if (hadHotspots) setProjectedHotspots([]);
                hadHotspots = false;
            } else {
                hadHotspots = true;
                setProjectedHotspots(
                    projectHotspots(
                        camera,
                        hotspotsRef.current,
                        container.clientWidth,
                        container.clientHeight
                    )
                );
            }

            const gp = guidePitchRef.current;
            if (gp === undefined) {
                if (hadGuide) setGuideLine([]);
                hadGuide = false;
            } else {
                hadGuide = true;
                const cam = { lon: lonRef.current, lat: latRef.current, fov: fovRef.current, width: container.clientWidth, height: container.clientHeight };
                const segments: [number, number][][] = [];
                let seg: [number, number][] = [];
                for (let off = -120; off <= 120; off += 4) {
                    const pt = projectPoint(yawPitchToVector(cam.lon + off, gp), cam);
                    if (pt) seg.push(pt);
                    else if (seg.length) {
                        segments.push(seg);
                        seg = [];
                    }
                }
                if (seg.length) segments.push(seg);
                setGuideLine(segments);
            }

            const pending = walkRequestRef.current;
            if (pending && (!walk || walk.request !== pending)) beginWalk(pending);
            if (!renderWalk()) renderer.render(scene, camera);

            // Báo "sẵn sàng" đúng 1 lần, khi khung hình đầu CÓ ẢNH đã vẽ xong (không phải khung đen
            // trước khi texture tải xong), để nơi gọi (PanoramaViewerModal) biết lúc nào hoà sang cảnh này.
            if (!hasSignaledReady && sphere) {
                hasSignaledReady = true;
                setIsReady(true);
            }
        };

        render();

        return () => {
            disposed = true;
            if (animationFrameId !== null) cancelAnimationFrame(animationFrameId);
            resizeObserver.disconnect();
            finishWalkRequest(false);
            walk?.texture?.dispose();

            geometry.dispose();
            if (sphere) {
                const material = sphere.material as THREE.MeshBasicMaterial;
                material.map?.dispose();
                material.dispose();
            }
            walkMaterial.dispose();
            walkQuad.geometry.dispose();
            scene.clear();
            renderer.dispose();
            container.removeChild(renderer.domElement);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [imageUrl]);

    // lonRef/latRef/fovRef lộ ra cho editor (bấm lên ảnh -> tính yaw/pitch,
    // xoay tới một hotspot) — viewer thường không cần dùng.
    return { containerRef, projectedHotspots, guideLine, loadError, isReady, lonRef, latRef, fovRef, startWalk };
}
