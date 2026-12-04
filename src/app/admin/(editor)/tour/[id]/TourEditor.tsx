"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { WarningCircleIcon, WarningIcon } from "@phosphor-icons/react";
import PanoramaCanvas, { type PanoramaViewHandle } from "@/components/panorama/PanoramaCanvas";
import type { HotspotItem, PanoramaHotspot } from "@/components/panorama/types";
import HotspotInfoModal from "@/components/panorama/HotspotInfoModal";
import { TourKindIcon } from "@/components/panorama/TourIcons";
import { formatVnd } from "@/lib/format";
import { FLOOR_PITCH, changesFloor, resolveNavKind } from "@/lib/tour/navKind";
import { AdminApiError } from "@/lib/admin/apiClient";
import { getHotelWithTypedRooms } from "@/lib/admin/resources";
import type { Room } from "@/lib/admin/types";
import { saveHotspots, syncTour, updateScene } from "@/lib/tour/resources";
import { carryYaw, normalizeYaw, yawPitchToVector } from "@/lib/tour/geometry";
import type { HotspotInput, TourScene, UpdateSceneInput } from "@/lib/tour/types";
import EditorTopBar from "./_components/EditorTopBar";
import ToolGroup from "./_components/ToolGroup";
import HotspotCard from "./_components/HotspotCard";
import SceneChip from "./_components/SceneChip";
import SiteMapDialog from "./_components/SiteMapDialog";
import { isLinkAllowed } from "./_lib/linkRules";
import SceneRail from "./_components/SceneRail";
import SceneSettings from "./_components/SceneSettings";
import { newDraft, toDrafts, toInputs, validateDrafts, type HotspotDraft } from "./_lib/draft";
import { computeIssues, type EditorTask } from "./_lib/tasks";
import { TOOL_LABEL, autoLabel, hasLinkTo, snapPitch, targetGroups, toolOf, type EditorTool, type PlaceTool } from "./_lib/tools";
import { useDraftState } from "./_hooks/draftHistory";
import { useEditorShortcuts, useRefreshOnFocus, useWarnBeforeUnload } from "./_hooks/editorHooks";
import EditorToasts from "./_components/EditorToasts";
import EmptyStage from "./_components/EmptyStage";
import ViewControls from "./_components/ViewControls";
import styles from "./TourEditor.module.css";

// Đặt điểm mới bằng một nút (có thể nối sẵn tới 1 ảnh — từ "Việc còn thiếu"), hoặc dời điểm đang có.
type Placing = { mode: "new"; tool: PlaceTool; targetSceneId?: string } | { mode: "move"; key: string };

// Mỗi lần bấm nút/phím +/− đổi FOV bấy nhiêu độ.
const ZOOM_STEP = 8;

const errorText = (e: unknown, fallback: string) => (e instanceof AdminApiError || e instanceof Error ? e.message : fallback);

const PLACING_HINT: Record<PlaceTool, string> = {
  WALK: "Lối đi: bấm lên SÀN theo hướng khách sẽ đi tới",
  DOOR: "Cửa: bấm lên cửa phòng, cửa thang máy hoặc cửa ra",
  INFO: "Thông tin: bấm lên đồ vật hoặc chỗ muốn giới thiệu",
};

// Editor tour 360° (mở ở tab riêng, toàn màn hình) — docs/TOUR_360_EDITOR.md. Ảnh 360 là dữ liệu gốc,
// upload/xoá ở trang quản lý khách sạn / phòng; ở đây chỉ chọn ảnh ở cột trái rồi gắn điểm bằng 3 nút
// Lối đi / Cửa / Thông tin trên thanh trên cùng. Chọn một điểm thì thẻ sửa nổi trên ảnh. Bản nháp các
// điểm của ảnh đang mở nằm ở state cục bộ (có hoàn tác/làm lại) tới khi Lưu; đổi ảnh hoặc đóng tab
// khi chưa lưu đều được cảnh báo. Danh sách ảnh tự làm mới khi tab lấy lại focus.
export default function TourEditor({ hotelId }: { hotelId: number }) {
  const router = useRouter();

  const [hotelName, setHotelName] = useState("");
  const [rooms, setRooms] = useState<Room[]>([]);
  const [scenes, setScenes] = useState<TourScene[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { draft, apply: applyDraft, reset: resetDraft, undo, redo, canUndo, canRedo } = useDraftState();
  const [dirty, setDirty] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [placing, setPlacing] = useState<Placing | null>(null);
  const [lookAt, setLookAt] = useState<{ yaw: number; pitch: number; key: number } | undefined>();
  // "Xem như khách": khung ảnh hiện đúng như viewer công khai (dùng cả bản nháp chưa lưu).
  const [preview, setPreview] = useState(false);
  const [previewInfo, setPreviewInfo] = useState<PanoramaHotspot | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [sceneCardOpen, setSceneCardOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const viewRef = useRef<PanoramaViewHandle | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const skipUnloadRef = useRef(false);
  const refreshingRef = useRef(false);

  const roomOrder = useMemo(() => rooms.map((r) => r.id), [rooms]);
  const issues = useMemo(() => computeIssues(scenes, rooms), [scenes, rooms]);
  const selectedScene = scenes.find((s) => s.id === selectedId) ?? null;
  const sceneById = useMemo(() => new Map(scenes.map((s) => [s.id, s])), [scenes]);

  const flash = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3800);
  };

  const roomName = useCallback((roomId: number) => rooms.find((r) => r.id === roomId)?.name ?? `Phòng #${roomId}`, [rooms]);
  const scopeLabel = (scene: TourScene) => (scene.roomId === null ? "Khu chung (sảnh, hành lang…)" : roomName(scene.roomId));

  // Đặt ảnh đang mở + nạp lại bản nháp từ dữ liệu server của ảnh đó.
  const openScene = (list: TourScene[], sceneId: string | null) => {
    const scene = list.find((s) => s.id === sceneId) ?? null;
    setSelectedId(scene?.id ?? null);
    resetDraft(scene ? toDrafts(scene.hotspots) : []);
    setDirty(false);
    setSelectedKey(null);
    setPlacing(null);
    setSceneCardOpen(false);
    setError("");
  };

  // Đồng bộ với server (BE tự sinh scene cho ảnh mới upload) mà KHÔNG đụng vào bản nháp đang sửa.
  const reloadData = useCallback(async () => {
    const [{ hotel, rooms: r }, tour] = await Promise.all([getHotelWithTypedRooms(hotelId), syncTour(hotelId)]);
    setHotelName(hotel.name);
    setRooms(r);
    setScenes(tour.scenes);
    return tour;
  }, [hotelId]);

  const load = () => {
    setLoading(true);
    setLoadError("");
    reloadData()
      .then((tour) => openScene(tour.scenes, tour.startSceneId ?? tour.scenes[0]?.id ?? null))
      .catch((e) => setLoadError(errorText(e, "Không tải được dữ liệu tour")))
      .finally(() => setLoading(false));
  };
  useEffect(load, [hotelId]); // eslint-disable-line react-hooks/set-state-in-effect, react-hooks/exhaustive-deps -- tải dữ liệu ban đầu từ API, một external system

  // Làm mới danh sách khi tab lấy lại focus: người dùng vừa upload/xoá ảnh ở tab quản lý. Nếu ảnh
  // ĐANG MỞ đã bị xoá thì chuyển sang ảnh khác và báo. `focus` và `visibilitychange` thường nổ cùng
  // lúc nên chặn chạy chồng.
  const refreshFromServer = async () => {
    if (document.visibilityState !== "visible" || refreshingRef.current) return;
    refreshingRef.current = true;
    try {
      const tour = await reloadData();
      if (selectedId && !tour.scenes.some((s) => s.id === selectedId)) {
        openScene(tour.scenes, tour.startSceneId ?? tour.scenes[0]?.id ?? null);
        setError("Ảnh đang mở đã bị xoá ở trang quản lý — đã chuyển sang ảnh khác");
      }
    } catch {
      // Im lặng: lần lấy lại focus sau sẽ thử lại.
    } finally {
      refreshingRef.current = false;
    }
  };
  const refreshRef = useRefreshOnFocus(refreshFromServer);

  // Cảnh báo khi đóng/tải lại tab lúc còn điểm chưa lưu.
  useWarnBeforeUnload(dirty, skipUnloadRef);

  const confirmDiscard = () => !dirty || window.confirm("Ảnh đang mở có thay đổi chưa lưu. Bỏ các thay đổi đó?");

  const handleSelectScene = (sceneId: string) => {
    if (sceneId === selectedId || !confirmDiscard()) return false;
    openScene(scenes, sceneId);
    return true;
  };

  const patchDraft = (key: string, patch: Partial<HotspotDraft>) => {
    // Cùng khoá -> gõ liên tiếp trong 1 ô chỉ tính là một bước hoàn tác.
    applyDraft((prev) => prev.map((d) => (d.key === key ? { ...d, ...patch } : d)), `edit:${key}:${Object.keys(patch).join(",")}`);
    setDirty(true);
  };

  // Chọn nơi đến: nhãn tự điền nếu đang trống hoặc vẫn là nhãn tự điền của nơi đến cũ (người dùng chưa sửa).
  const handleChangeTarget = (key: string, targetId: string) => {
    const d = draft.find((x) => x.key === key);
    const target = sceneById.get(targetId);
    if (!d || !selectedScene || !target) return;
    const old = d.targetSceneId ? sceneById.get(d.targetSceneId) : undefined;
    const oldLabel = old ? autoLabel(selectedScene, old, roomName) : null;
    const next = autoLabel(selectedScene, target, roomName);
    const patch: Partial<HotspotDraft> = { targetSceneId: targetId };
    if (!d.nameVi.trim() || d.nameVi === oldLabel?.vi) patch.nameVi = next.vi;
    if (!d.nameEn.trim() || d.nameEn === oldLabel?.en) patch.nameEn = next.en;
    applyDraft((prev) => prev.map((x) => (x.key === key ? { ...x, ...patch } : x)));
    setDirty(true);
  };

  // Giữ điểm ở đúng vùng của nút nó thuộc về khi dời/kéo: lối đi ở trên sàn, cửa ở trên đường sàn.
  const snapFor = (d: HotspotDraft, pitch: number) =>
    selectedScene ? snapPitch(toolOf(d, selectedScene, sceneById.get(d.targetSceneId ?? "")), pitch) : pitch;

  const handlePick = (yaw: number, pitch: number) => {
    if (!placing || !selectedScene) return;
    if (placing.mode === "new") {
      const created = newDraft(placing.tool === "INFO" ? "INFO" : "NAVIGATION", yaw, snapPitch(placing.tool, pitch));
      const target = placing.targetSceneId ? sceneById.get(placing.targetSceneId) : undefined;
      if (target) {
        const label = autoLabel(selectedScene, target, roomName);
        Object.assign(created, { targetSceneId: target.id, nameVi: label.vi, nameEn: label.en });
      }
      applyDraft((prev) => [...prev, created]);
      setSelectedKey(created.key);
      // Xoay điểm vừa đặt ra giữa ảnh để thẻ sửa (góc trên-phải) không che mất nó.
      setLookAt((prev) => ({ yaw, pitch: created.pitch, key: (prev?.key ?? 0) + 1 }));
    } else {
      applyDraft((prev) => prev.map((d) => (d.key === placing.key ? { ...d, yaw, pitch: snapFor(d, pitch) } : d)));
    }
    setDirty(true);
    setPlacing(null);
  };

  // Kéo điểm trực tiếp trên ảnh: gộp cả lần kéo thành một bước hoàn tác.
  const handleMoveHotspot = (key: string, yaw: number, pitch: number) => {
    applyDraft((prev) => prev.map((d) => (d.key === key ? { ...d, yaw, pitch: snapFor(d, pitch) } : d)), `drag:${key}`);
    setSelectedKey(key);
    setDirty(true);
  };

  const focusHotspot = (key: string) => {
    setSelectedKey(key);
    const d = draft.find((x) => x.key === key);
    // key tăng dần để bấm lại cùng điểm vẫn xoay tới.
    if (d) setLookAt((prev) => ({ yaw: d.yaw, pitch: d.pitch, key: (prev?.key ?? 0) + 1 }));
  };

  const handleRemoveHotspot = (key: string) => {
    applyDraft((prev) => prev.filter((d) => d.key !== key));
    setSelectedKey(null);
    setDirty(true);
  };

  const handleDuplicateHotspot = (key: string) => {
    const source = draft.find((d) => d.key === key);
    if (!source) return;
    // Lệch sang bên một chút để bản sao không đè kín bản gốc.
    const copy: HotspotDraft = { ...source, key: crypto.randomUUID(), yaw: normalizeYaw(source.yaw + 8) };
    applyDraft((prev) => [...prev, copy]);
    setSelectedKey(copy.key);
    setDirty(true);
  };

  // Giữ điểm đang chọn nếu nó vẫn còn sau khi hoàn tác/làm lại (thẻ không bị đóng đột ngột).
  const afterHistoryStep = (restored: HotspotDraft[] | null) => {
    if (!restored) return;
    setDirty(true);
    setSelectedKey((current) => (current && restored.some((d) => d.key === current) ? current : null));
  };
  const handleUndo = () => afterHistoryStep(undo());
  const handleRedo = () => afterHistoryStep(redo());

  // Lỗi 404/409 khi lưu thường nghĩa là ảnh (nguồn hoặc đích) vừa bị xoá ở tab quản lý — báo rõ và
  // tải lại danh sách để danh sách nơi đến phản ánh đúng.
  const handleSaveError = (e: unknown, fallback: string) => {
    setError(errorText(e, fallback));
    if (e instanceof AdminApiError && (e.status === 404 || e.status === 409)) void refreshRef.current();
  };

  // Sau khi lưu ảnh đang mở: tạo lối quay về trong từng ảnh đích chưa có lối về (điểm được đánh dấu
  // "Tự tạo lối quay về"). Hướng lối về = ngược hướng lối đi (quy đổi theo heading của 2 ảnh nếu có);
  // lối đi bộ về nằm trên sàn như lối đi, còn lại đặt ngang tầm mắt — mở ảnh kia để chỉnh nếu cần.
  const createReturns = async (source: TourScene, drafts: HotspotDraft[], list: TourScene[]) => {
    let latest = list;
    let made = 0;
    for (const d of drafts) {
      if (d.type !== "NAVIGATION" || !d.withReturn || !d.targetSceneId) continue;
      const target = latest.find((s) => s.id === d.targetSceneId);
      if (!target || hasLinkTo(target, source.id) || !isLinkAllowed(target, source)) continue;
      const walk = toolOf(d, source, target) === "WALK";
      const label = autoLabel(target, source, roomName);
      const reverse: HotspotInput = {
        type: "NAVIGATION",
        yaw: carryYaw(normalizeYaw(d.yaw + 180), source.heading ?? undefined, target.heading ?? undefined),
        pitch: walk ? d.pitch : 0,
        nameVi: label.vi,
        nameEn: label.en,
        descriptionVi: "",
        descriptionEn: "",
        targetSceneId: source.id,
      };
      const saved = await saveHotspots(target.id, [...toInputs(toDrafts(target.hotspots)), reverse]);
      latest = latest.map((s) => (s.id === target.id ? { ...s, hotspots: saved } : s));
      made++;
    }
    return { latest, made };
  };

  const handleSaveHotspots = async () => {
    if (!selectedScene || busy || !dirty) return;
    const invalid = validateDrafts(draft);
    if (invalid) {
      setError(invalid);
      return;
    }
    // Đích đã bị xoá ở tab khác, hoặc vi phạm luật liên kết: báo ngay, khỏi chờ server.
    const badLink = draft.find((d) => {
      if (d.type !== "NAVIGATION" || !d.targetSceneId) return false;
      const target = sceneById.get(d.targetSceneId);
      return !target || !isLinkAllowed(selectedScene, target);
    });
    if (badLink) {
      setSelectedKey(badLink.key);
      setError(`Điểm «${badLink.nameVi.trim() || "chưa đặt tên"}» trỏ tới ảnh không còn hợp lệ — hãy chọn lại nơi đến`);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const saved = await saveHotspots(selectedScene.id, toInputs(draft));
      const afterSave = scenes.map((s) => (s.id === selectedScene.id ? { ...s, hotspots: saved } : s));
      setScenes(afterSave);
      const pending = draft;
      resetDraft(toDrafts(saved));
      setDirty(false);
      setSelectedKey(null);
      const { latest, made } = await createReturns({ ...selectedScene, hotspots: saved }, pending, afterSave);
      setScenes(latest);
      flash(made > 0 ? `Đã lưu · đã tạo ${made} lối quay về` : "Đã lưu");
    } catch (e) {
      handleSaveError(e, "Lưu thất bại");
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateScene = async (input: UpdateSceneInput) => {
    if (!selectedScene) return;
    setBusy(true);
    setError("");
    try {
      await updateScene(selectedScene.id, input);
      await reloadData();
      flash("Đã cập nhật ảnh");
    } catch (e) {
      handleSaveError(e, "Cập nhật ảnh thất bại");
    } finally {
      setBusy(false);
    }
  };

  // Đóng tab: window.close() chỉ chạy được với tab do script/link mở; nếu trình duyệt từ chối thì quay
  // về trang quản lý khách sạn.
  const handleClose = () => {
    if (dirty && !window.confirm("Có thay đổi chưa lưu. Đóng và bỏ các thay đổi đó?")) return;
    skipUnloadRef.current = true;
    window.close();
    window.setTimeout(() => {
      skipUnloadRef.current = false;
      router.push(`/admin/hotels/${hotelId}`);
    }, 250);
  };

  const startPlacing = (tool: PlaceTool, targetSceneId?: string) => {
    setPreview(false);
    setSelectedKey(null);
    setPlacing({ mode: "new", tool, targetSceneId });
  };

  const handleToolChange = (tool: EditorTool) => {
    if (tool === "ROTATE") {
      setPreview(false);
      setPlacing(null);
    } else startPlacing(tool);
  };

  const togglePreview = () => {
    setPlacing(null);
    setPreviewInfo(null);
    setSelectedKey(null);
    setPreview((v) => !v);
  };

  // "Làm" ở Việc còn thiếu: mở đúng ảnh, bật sẵn đúng nút, nối sẵn tới đúng nơi.
  const runTask = (task: EditorTask) => {
    if (task.sceneId !== selectedId && !handleSelectScene(task.sceneId)) return;
    setPreview(false);
    if (task.openSceneCard) setSceneCardOpen(true);
    if (task.tool) startPlacing(task.tool, task.targetSceneId);
  };

  const pickFromMap = (sceneId: string) => {
    setMapOpen(false);
    handleSelectScene(sceneId);
  };

  useEditorShortcuts({
    save: handleSaveHotspots,
    undo: handleUndo,
    redo: handleRedo,
    remove: handleRemoveHotspot,
    duplicate: handleDuplicateHotspot,
    selectedKey,
    startPlacing: (tool) => startPlacing(tool),
    // Esc lùi từng bước: thôi đặt điểm -> thôi xem như khách -> đóng thẻ "Ảnh này" -> đóng thẻ điểm.
    cancel: () => {
      if (placing) setPlacing(null);
      else if (preview) setPreview(false);
      else if (sceneCardOpen) setSceneCardOpen(false);
      else setSelectedKey(null);
    },
    togglePreview,
    toggleMap: () => setMapOpen((v) => !v),
    toggleFocus: () => setFocusMode((v) => !v),
    zoomIn: () => viewRef.current?.zoom(-ZOOM_STEP),
    zoomOut: () => viewRef.current?.zoom(ZOOM_STEP),
    resetView: () => viewRef.current?.reset(),
  });

  // Điểm trên khung ảnh. Cùng kiểu điểm bấm với viewer: biểu tượng suy ra từ chỗ đặt. Khi sửa: mọi điểm
  // (cả lối đi bộ) là điểm tại chỗ gắn để chọn/kéo. Khi "Xem như khách": lối đi bộ thành chevron trên
  // sàn, bấm lối đi thì mở ảnh đích.
  const roomById = new Map(rooms.map((r) => [r.id, r]));
  const kindOf = (d: HotspotDraft) => {
    const target = d.type === "NAVIGATION" ? sceneById.get(d.targetSceneId ?? "") : undefined;
    const kind = d.type === "INFO" ? "INFO" : target && selectedScene ? resolveNavKind(selectedScene, target, d.pitch) : "LINK";
    return { target, kind } as const;
  };
  const canvasHotspots: HotspotItem[] = selectedScene
    ? draft.map((d) => {
        const { target, kind } = kindOf(d);
        const room = kind === "DOOR" && target?.roomId != null ? roomById.get(target.roomId) : undefined;
        const position = yawPitchToVector(d.yaw, d.pitch);
        const item: HotspotItem = {
          id: d.key,
          type: d.type,
          kind,
          floorChange: kind === "LINK" && target ? changesFloor(selectedScene.nameVi, target.nameVi, d.nameVi) : false,
          name: d.nameVi || (d.type === "NAVIGATION" ? "Chọn nơi đến…" : "Chưa đặt tên"),
          position,
          previewImageUrl: target?.imageUrl,
          previewLabel: room?.name ?? target?.nameVi,
          plateSubtitle: room?.roomType?.roomTypeName,
          previewMeta: room?.price ? `${formatVnd(room.price)} / đêm` : undefined,
          onPress: () => setSelectedKey(d.key),
        };
        if (!preview) return { ...item, asPoint: true, selected: d.key === selectedKey };
        return {
          ...item,
          // Nhãn như khách thấy: cửa phòng "Phòng 102 · Standard", lối ra "Ra hành lang".
          name:
            kind === "DOOR" && room
              ? [room.name, room.roomType?.roomTypeName].filter(Boolean).join(" · ")
              : kind === "EXIT"
                ? "Ra hành lang"
                : item.name,
          onPress: () => {
            if (d.type === "INFO") {
              setPreviewInfo({ id: d.key, type: "INFO", name: d.nameVi, description: d.descriptionVi || undefined, position });
            } else if (target) {
              handleSelectScene(target.id);
            }
          },
        };
      })
    : [];

  const selectedDraft = draft.find((d) => d.key === selectedKey);
  const movingDraft = placing?.mode === "move" ? draft.find((d) => d.key === placing.key) : undefined;
  // Đường sàn: hiện khi đang đặt lối đi / cửa, đang dời hoặc đang chọn một lối (không hiện khi xem như khách).
  const showGuide =
    !preview &&
    ((placing?.mode === "new" && placing.tool !== "INFO") ||
      movingDraft?.type === "NAVIGATION" ||
      (!placing && selectedDraft?.type === "NAVIGATION"));

  if (loading) {
    return (
      <div className={styles.root}>
        <div className={styles.center}>Đang tải tour...</div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className={styles.root}>
        <div className={styles.center}>
          <WarningCircleIcon size={32} weight="light" />
          <p style={{ margin: 0 }}>{loadError}</p>
          <button type="button" className={styles.primaryButton} onClick={load}>
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  const activeTool: EditorTool = placing?.mode === "new" ? placing.tool : "ROTATE";
  const pendingTarget = placing?.mode === "new" && placing.targetSceneId ? sceneById.get(placing.targetSceneId) : undefined;
  const hint = preview
    ? "Xem như khách — bấm lối đi để sang ảnh đó · V hoặc Esc để quay lại sửa"
    : placing?.mode === "new"
      ? `${PLACING_HINT[placing.tool]}${pendingTarget ? ` · nối tới «${pendingTarget.nameVi}»` : ""} · Esc để thôi`
      : placing?.mode === "move"
        ? "Bấm lên ảnh để chọn chỗ mới · Esc để thôi"
        : null;

  const cardTool = selectedDraft && selectedScene ? toolOf(selectedDraft, selectedScene, sceneById.get(selectedDraft.targetSceneId ?? "")) : null;
  const cardTarget = selectedDraft?.targetSceneId ? sceneById.get(selectedDraft.targetSceneId) : undefined;

  return (
    <div className={styles.root}>
      <EditorTopBar
        hotelName={hotelName}
        sceneName={selectedScene?.nameVi ?? null}
        tools={<ToolGroup tool={activeTool} onChange={handleToolChange} disabled={preview || !selectedScene} mapOpen={mapOpen} onOpenMap={() => setMapOpen(true)} />}
        dirty={dirty}
        busy={busy}
        canUndo={canUndo}
        canRedo={canRedo}
        preview={preview}
        onClose={handleClose}
        onSave={handleSaveHotspots}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onTogglePreview={togglePreview}
      />

      <div className={styles.body}>
        {!focusMode && (
          <aside className={styles.rail}>
            <SceneRail
              hotelId={hotelId}
              scenes={scenes}
              rooms={rooms}
              issues={issues}
              selectedId={selectedId}
              onSelect={handleSelectScene}
              onRunTask={runTask}
            />
          </aside>
        )}

        <main className={styles.stage}>
          {selectedScene ? (
            <>
              <PanoramaCanvas
                ref={viewRef}
                imageUrl={selectedScene.imageUrl}
                hotspots={canvasHotspots}
                onPick={placing && !preview ? handlePick : undefined}
                onMoveHotspot={preview ? undefined : handleMoveHotspot}
                lookAt={lookAt}
                crosshair={Boolean(placing) && !preview}
                guidePitch={showGuide ? FLOOR_PITCH : undefined}
              />
              <HotspotInfoModal info={previewInfo} onClose={() => setPreviewInfo(null)} />
              {hint && <div className={styles.stageHint}>{hint}</div>}

              {selectedDraft && cardTool && !preview && (
                <HotspotCard
                  key={selectedDraft.key}
                  draft={selectedDraft}
                  tool={cardTool}
                  current={selectedScene}
                  target={cardTarget}
                  targetInvalid={Boolean(selectedDraft.targetSceneId) && (!cardTarget || !isLinkAllowed(selectedScene, cardTarget))}
                  groups={cardTool === "INFO" ? [] : targetGroups(cardTool, selectedScene, scenes, roomOrder, roomName)}
                  hasReturn={Boolean(cardTarget && hasLinkTo(cardTarget, selectedScene.id))}
                  autoNamed={kindOf(selectedDraft).kind === "DOOR" || kindOf(selectedDraft).kind === "EXIT"}
                  disabled={busy}
                  onChangeTarget={(id) => handleChangeTarget(selectedDraft.key, id)}
                  onChange={(patch) => patchDraft(selectedDraft.key, patch)}
                  onMove={() => setPlacing({ mode: "move", key: selectedDraft.key })}
                  onDuplicate={() => handleDuplicateHotspot(selectedDraft.key)}
                  onRemove={() => handleRemoveHotspot(selectedDraft.key)}
                  onClose={() => setSelectedKey(null)}
                />
              )}

              <SceneChip
                sceneName={selectedScene.nameVi}
                pointCount={draft.length}
                open={sceneCardOpen}
                onToggle={() => setSceneCardOpen((v) => !v)}
                onClose={() => setSceneCardOpen(false)}
                points={
                  draft.length === 0 ? (
                    <p className={styles.hint}>Chưa có điểm nào. Chọn Lối đi, Cửa hoặc Thông tin trên thanh trên cùng rồi bấm lên ảnh.</p>
                  ) : (
                    <div className={styles.pointList}>
                      {draft.map((d) => {
                        const { target, kind } = kindOf(d);
                        const missing = d.type === "NAVIGATION" && !target;
                        return (
                          <button key={d.key} type="button" className={d.key === selectedKey ? styles.pointRowActive : styles.pointRow} onClick={() => focusHotspot(d.key)}>
                            <TourKindIcon kind={kind} floorChange={kind === "LINK" && target ? changesFloor(selectedScene.nameVi, target.nameVi, d.nameVi) : false} size={14} />
                            <span className={styles.pointName}>
                              {TOOL_LABEL[toolOf(d, selectedScene, target)]}: {d.nameVi || "chưa đặt tên"}
                            </span>
                            {missing && <WarningIcon size={13} weight="fill" className={styles.warnIcon} />}
                          </button>
                        );
                      })}
                    </div>
                  )
                }
                settings={<SceneSettings key={selectedScene.id} hotelId={hotelId} scene={selectedScene} scopeLabel={scopeLabel(selectedScene)} busy={busy} onSave={handleUpdateScene} />}
              />

              <ViewControls
                focusMode={focusMode}
                onZoomIn={() => viewRef.current?.zoom(-ZOOM_STEP)}
                onZoomOut={() => viewRef.current?.zoom(ZOOM_STEP)}
                onReset={() => viewRef.current?.reset()}
                onToggleFocus={() => setFocusMode((v) => !v)}
              />
            </>
          ) : (
            <EmptyStage hotelId={hotelId} />
          )}

          <EditorToasts error={error} notice={notice} onDismissError={() => setError("")} />
        </main>
      </div>

      {mapOpen && <SiteMapDialog scenes={scenes} rooms={rooms} currentSceneId={selectedId} onPick={pickFromMap} onClose={() => setMapOpen(false)} />}
    </div>
  );
}
