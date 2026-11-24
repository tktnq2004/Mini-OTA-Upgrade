import * as THREE from "three";
import { normalizeYaw } from "@/lib/tour/geometry";
import { CHEVRON, onFloor, projectShape, spreadAngles } from "@/lib/tour/floor";
import type { HotspotItem, ProjectedHotspot } from "./types";

// Bán kính đặt hotspot, nhỏ hơn SPHERE_RADIUS (xem usePanoramaScene.ts) một
// chút để luôn nổi phía trước mặt cầu panorama thay vì chìm vào bên trong texture.
const HOTSPOT_RADIUS = 490;
const DEG = 180 / Math.PI;

// Điều hướng kiểu Street View: chevron nằm trên mặt sàn quanh chân người xem (mắt cao 1, chevron
// cách chân RING_DISTANCE), theo hướng từng lối đi. Đây là hình 3D thật trên sàn nên khi ngẩng lên
// nó trôi khỏi đáy màn hình, cúi xuống thì hiện rõ. Lối ở sau lưng (lệch quá BEHIND_YAW) thì ẩn.
const RING_DISTANCE = 1.6;
const CHEVRON_SIZE = 0.5;
const BEHIND_YAW = 95;
// Hai lối gần cùng hướng: tách chevron ra tối thiểu chừng này độ.
const MIN_SEPARATION = 24;

// Chiếu toạ độ 3D của mỗi hotspot (nằm trên mặt cầu panorama) xuống toạ độ 2D
// màn hình theo góc nhìn hiện tại của camera, đồng thời xác định hotspot có
// đang nằm phía sau lưng camera hay không để ẩn/hiện nút bấm phù hợp.
// Port thuần logic Three.js từ bản React Native — không có phần nào phụ
// thuộc nền tảng nên giữ nguyên gần như 100%.
export function projectHotspots(
    camera: THREE.PerspectiveCamera,
    hotspots: HotspotItem[],
    screenWidth: number,
    screenHeight: number
): ProjectedHotspot[] {
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    const cam = {
        lon: Math.atan2(camDir.z, camDir.x) * DEG,
        lat: Math.asin(Math.max(-1, Math.min(1, camDir.y))) * DEG,
        fov: camera.fov,
        width: screenWidth,
        height: screenHeight,
    };

    // Hướng hiển thị của các chevron (so với hướng nhìn), đã tách những lối quá sát nhau.
    const walk = hotspots.filter((hs) => hs.kind === "WALK" && !hs.asPoint);
    const shown = spreadAngles(
        walk.map((hs) => normalizeYaw(Math.atan2(hs.position[2], hs.position[0]) * DEG - cam.lon)),
        MIN_SEPARATION
    );
    const relYawById = new Map(walk.map((hs, i) => [hs.id, shown[i]]));
    // Màn hình dọc (điện thoại) hẹp ngang: thu nhỏ chevron để không chiếm cả đáy màn hình.
    const chevronSize = CHEVRON_SIZE * Math.max(0.55, Math.min(1, screenWidth / screenHeight / 1.4));

    return hotspots.map((hs) => {
        const unit = new THREE.Vector3(...hs.position).normalize();
        const pitch = Math.asin(Math.max(-1, Math.min(1, unit.y))) * DEG;
        const pos3D = unit.clone().multiplyScalar(HOTSPOT_RADIUS);
        const isBehind = pos3D.clone().normalize().dot(camDir) < 0.2;

        pos3D.project(camera);

        const screenX = ((pos3D.x + 1) * screenWidth) / 2;
        const screenY = ((-pos3D.y + 1) * screenHeight) / 2;

        if (hs.kind === "WALK" && !hs.asPoint) {
            const rel = relYawById.get(hs.id) ?? 0;
            const yaw = cam.lon + rel;
            const floorPoints =
                Math.abs(rel) > BEHIND_YAW ? null : projectShape(onFloor(CHEVRON, yaw, RING_DISTANCE, yaw, chevronSize), cam);
            return { ...hs, screenX, screenY, pitch, visible: floorPoints !== null, floorPoints: floorPoints ?? undefined };
        }

        return {
            ...hs,
            screenX,
            screenY,
            visible: !isBehind && pos3D.z < 1,
            pitch,
        };
    });
}
