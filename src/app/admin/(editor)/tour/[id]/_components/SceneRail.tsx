"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowSquareOutIcon, CaretDownIcon, CaretRightIcon, CheckCircleIcon } from "@phosphor-icons/react";
import type { Room } from "@/lib/admin/types";
import type { TourScene } from "@/lib/tour/types";
import type { EditorTask, TourIssues } from "../_lib/tasks";
import { floorLabel, shortSceneName } from "../_lib/tools";
import { floorOf } from "@/lib/tour/navKind";
import styles from "../TourEditor.module.css";

interface SceneRailProps {
  hotelId: number;
  scenes: TourScene[];
  rooms: Room[];
  issues: TourIssues;
  selectedId: string | null;
  onSelect: (sceneId: string) => void;
  onRunTask: (task: EditorTask) => void;
}

type RailTab = "scenes" | "tasks";

// Không dùng ảnh gốc 4096x2048 cho khung nhỏ: mỗi ảnh chiếm ~33 MB khi giải mã, lăn cột bị giật.
function SceneThumb({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <Image src={src} alt="" fill sizes="56px" className={styles.sceneThumb} onError={() => setFailed(true)} />;
}

const floorRank = (scene: TourScene) => {
  const f = floorOf(scene.nameVi);
  return f === null ? 1e6 : f === "G" ? -1 : Number(f);
};

// Cột trái mỏng, 2 tab:
//  - Ảnh 360: ảnh khu chung xếp theo tầng (đọc từ tên ảnh), rồi từng phòng (nhóm gập được). Chấm xanh = đủ,
//    chấm cam = còn việc (ảnh cụt, chưa có lối quay về, phòng chưa có cửa vào). Nhãn "Bắt đầu" = ảnh mở đầu.
//  - Việc còn thiếu: danh sách việc máy tự tìm, bấm "Làm" là mở đúng ảnh và bật sẵn đúng nút.
// Upload/xoá ảnh vẫn ở trang quản lý khách sạn / phòng (liên kết mở tab mới).
export default function SceneRail({ hotelId, scenes, rooms, issues, selectedId, onSelect, onRunTask }: SceneRailProps) {
  const [tab, setTab] = useState<RailTab>("scenes");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [emptyOpen, setEmptyOpen] = useState(false);

  const manageHref = `/admin/hotels/${hotelId}`;
  const knownRoomIds = new Set(rooms.map((r) => r.id));
  const hotelScenes = scenes.filter((s) => s.roomId === null).sort((a, b) => floorRank(a) - floorRank(b));
  const floors = [...new Set(hotelScenes.map(floorLabel))];
  const roomsWithScenes = rooms.filter((r) => scenes.some((s) => s.roomId === r.id));
  const roomsWithout = rooms.filter((r) => !scenes.some((s) => s.roomId === r.id));
  const orphans = scenes.filter((s) => s.roomId !== null && !knownRoomIds.has(s.roomId));

  const toggle = (key: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const renderScene = (scene: TourScene, label: string) => (
    <button
      key={scene.id}
      type="button"
      className={scene.id === selectedId ? styles.sceneRowActive : styles.sceneRow}
      onClick={() => onSelect(scene.id)}
      aria-current={scene.id === selectedId ? "true" : undefined}
      title={scene.nameVi}
    >
      <span className={styles.sceneThumbWrap}>
        <SceneThumb key={scene.imageUrl} src={scene.imageUrl} />
      </span>
      <span className={styles.sceneName}>{label}</span>
      {scene.entry && <span className={styles.badge}>Bắt đầu</span>}
      <span className={issues.sceneIds.has(scene.id) ? styles.statusWarn : styles.statusOk} aria-label={issues.sceneIds.has(scene.id) ? "Còn thiếu" : "Đủ"} />
    </button>
  );

  const renderGroup = (key: string, title: string, list: TourScene[], warn?: string) => {
    const open = list.some((s) => s.id === selectedId) || !collapsed.has(key);
    return (
      <section key={key} className={styles.group}>
        <button type="button" className={styles.groupHeader} onClick={() => toggle(key)} aria-expanded={open}>
          {open ? <CaretDownIcon size={11} weight="bold" /> : <CaretRightIcon size={11} weight="bold" />}
          <span className={styles.groupHeaderTitle}>{title}</span>
          {warn ? <span className={styles.groupWarnText}>{warn}</span> : <span className={styles.groupCount}>{list.length}</span>}
        </button>
        {open && <div className={styles.sceneList}>{list.map((s) => renderScene(s, key.startsWith("room") ? shortSceneName(s.nameVi) : s.nameVi))}</div>}
      </section>
    );
  };

  return (
    <>
      <div className={styles.railTabs} role="tablist">
        <button type="button" role="tab" aria-selected={tab === "scenes"} className={tab === "scenes" ? styles.railTabActive : styles.railTab} onClick={() => setTab("scenes")}>
          Ảnh 360 <span className={styles.railTabCount}>{scenes.length}</span>
        </button>
        <button type="button" role="tab" aria-selected={tab === "tasks"} className={tab === "tasks" ? styles.railTabActive : styles.railTab} onClick={() => setTab("tasks")}>
          Còn thiếu
          {issues.tasks.length > 0 && <span className={styles.railTabWarn}>{issues.tasks.length}</span>}
        </button>
      </div>

      {tab === "scenes" ? (
        <div className={styles.scroll}>
          {hotelScenes.length === 0 && (
            <p className={styles.hint}>
              Chưa có ảnh khu chung (sảnh, hành lang…).{" "}
              <a className={styles.railLink} href={manageHref} target="_blank" rel="noopener noreferrer">
                Upload ở trang quản lý khách sạn <ArrowSquareOutIcon size={12} weight="bold" />
              </a>
            </p>
          )}
          {floors.map((floor) =>
            renderGroup(
              `floor-${floor}`,
              floor,
              hotelScenes.filter((s) => floorLabel(s) === floor)
            )
          )}

          {roomsWithScenes.length > 0 && <p className={styles.railSection}>Phòng</p>}
          {roomsWithScenes.map((room) =>
            renderGroup(
              `room-${room.id}`,
              room.name,
              scenes.filter((s) => s.roomId === room.id),
              issues.unreachableRooms.has(room.id) ? "chưa có cửa vào" : undefined
            )
          )}
          {orphans.length > 0 && renderGroup("room-orphans", "Phòng khác", orphans)}

          {roomsWithout.length > 0 && (
            <div className={styles.emptyRooms}>
              <button type="button" className={styles.collapseToggle} onClick={() => setEmptyOpen((v) => !v)} aria-expanded={emptyOpen}>
                {emptyOpen ? <CaretDownIcon size={11} weight="bold" /> : <CaretRightIcon size={11} weight="bold" />}
                Phòng chưa có ảnh 360 ({roomsWithout.length})
              </button>
              {emptyOpen && (
                <div className={styles.sceneList}>
                  {roomsWithout.map((room) => (
                    <div key={room.id} className={styles.emptyRoomRow}>
                      {room.name}
                    </div>
                  ))}
                  <a className={styles.railLink} href={manageHref} target="_blank" rel="noopener noreferrer">
                    Upload ở trang quản lý phòng <ArrowSquareOutIcon size={12} weight="bold" />
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className={styles.scroll}>
          {issues.tasks.length === 0 ? (
            <div className={styles.tasksDone}>
              <CheckCircleIcon size={28} weight="fill" />
              <p>Tour đã đủ: mọi phòng có cửa vào, mọi lối có chiều về.</p>
            </div>
          ) : (
            <>
              <p className={styles.hint} style={{ margin: "2px 4px 10px" }}>
                Tính trên các điểm đã lưu. Bấm <strong>Làm</strong> để mở đúng ảnh và bật sẵn đúng nút.
              </p>
              {issues.tasks.map((task) => (
                <div key={task.id} className={styles.taskCard}>
                  <p className={styles.taskTitle}>{task.title}</p>
                  <p className={styles.taskDetail}>{task.detail}</p>
                  <button type="button" className={styles.smallButton} onClick={() => onRunTask(task)}>
                    Làm
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      )}

      <div className={styles.railLegend}>
        <span>
          <span className={styles.statusOk} /> đủ
        </span>
        <span>
          <span className={styles.statusWarn} /> còn thiếu
        </span>
      </div>
    </>
  );
}
