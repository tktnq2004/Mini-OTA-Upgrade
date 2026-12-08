"use client";

import { useState } from "react";
import controls from "@/styles/controls.module.css";
import styles from "@/components/admin/adminPage.module.css";
import MediaGallery from "@/components/media/MediaGallery";
import ThumbnailUploader from "@/components/media/ThumbnailUploader";
import { AdminApiError, conflictLines } from "@/lib/admin/apiClient";
import { deleteRoom, updateRoom } from "@/lib/admin/resources";
import type { Room, RoomType } from "@/lib/admin/types";
import { formatPrice } from "@/lib/format";
import { roomAmenities, roomCapacity } from "@/lib/hotels/roomType";
import { useLanguage } from "@/components/i18n/LanguageProvider";

interface RoomCardProps {
    room: Room;
    // Loại phòng của hotel này — để đổi loại.
    roomTypes: RoomType[];
    onChanged: () => void;
}

// 1 phòng trong trang chi tiết hotel. Sức chứa, chính sách, tiện nghi, hướng nhìn thuộc loại
// phòng (sửa ở mục Loại phòng phía trên); ở đây chỉ sửa tên, giá, loại, mô tả, ảnh.
export default function RoomCard({ room, roomTypes, onChanged }: RoomCardProps) {
    const [expanded, setExpanded] = useState(false);
    const [form, setForm] = useState({
        name: room.name,
        price: room.price,
        roomTypeId: room.roomType?.id ?? 0,
        thumbnail: room.thumbnail,
        description: room.description,
    });
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const { t } = useLanguage();

    const handleSave = async () => {
        if (!form.roomTypeId) {
            setError(t("partner.room.errorType"));
            return;
        }
        setError("");
        setSaving(true);
        try {
            await updateRoom({ roomId: room.id, ...form });
            onChanged();
        } catch (e) {
            setError(e instanceof AdminApiError ? e.message : t("common.saveFailed"));
        } finally {
            setSaving(false);
        }
    };

    // Xoá phòng kéo theo toàn bộ ảnh của phòng. Nếu panorama của phòng đang được hotspot
    // Ở NGOÀI phòng (thường là "vào phòng" ở hành lang) trỏ tới, BE trả 409 kèm danh sách —
    // liệt kê rõ sẽ mất gì rồi hỏi lại mới xoá kèm (hotspot khác không bị ảnh hưởng).
    const handleDeleteRoom = async () => {
        if (!confirm(t("partner.room.confirmDelete", { name: room.name }))) return;
        try {
            await deleteRoom(room.id);
            onChanged();
        } catch (e) {
            if (e instanceof AdminApiError && e.status === 409) {
                const proceed = confirm(
                    t("partner.room.confirmDeleteLinked", {
                        name: room.name,
                        links: conflictLines(e)
                            .map((line) => `• ${line}`)
                            .join("\n"),
                    })
                );
                if (!proceed) return;
                try {
                    await deleteRoom(room.id, true);
                    onChanged();
                } catch (e2) {
                    setError(e2 instanceof AdminApiError ? e2.message : t("common.deleteFailed"));
                }
                return;
            }
            setError(e instanceof AdminApiError ? e.message : t("common.deleteFailed"));
        }
    };

    return (
        <div className={styles.card}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                    <strong>
                        #{room.id} — {room.name}
                    </strong>
                    <div style={{ fontSize: 12.5, color: "var(--color-text-muted)" }}>
                        {formatPrice(room.price)} {t("room.perNight")} ·{" "}
                        {room.roomType
                            ? `${room.roomType.roomTypeName} · ${t("admin.rooms.guestCount", { count: roomCapacity(room) })}`
                            : t("partner.rooms.noType")}
                    </div>
                </div>
                <div className={styles.rowActions}>
                    <button type="button" className={styles.linkButton} onClick={() => setExpanded((v) => !v)}>
                        {expanded ? t("admin.rooms.collapse") : t("common.edit")}
                    </button>
                    <button type="button" className={styles.linkButtonDanger} onClick={handleDeleteRoom}>
                        {t("common.delete")}
                    </button>
                </div>
            </div>

            <div className={styles.chipRow} style={{ marginTop: 10 }}>
                {roomAmenities(room).map((a) => (
                    <span key={a.id} className={styles.chip}>
                        {a.name}
                    </span>
                ))}
                {roomAmenities(room).length === 0 && (
                    <span style={{ fontSize: 12, color: "var(--color-text-faint)" }}>{t("admin.rooms.typeNoAmenities")}</span>
                )}
            </div>

            {expanded && (
                <div className={styles.stack} style={{ marginTop: 14 }}>
                    <div className={controls.field}>
                        <label className={controls.label}>{t("admin.rooms.thumbnail")}</label>
                        <ThumbnailUploader ownerType="ROOM" ownerId={room.id} />
                    </div>
                    <div className={controls.field}>
                        <label className={controls.label}>{t("admin.rooms.panoramas")}</label>
                        <MediaGallery ownerType="ROOM" ownerId={room.id} kind="PANORAMA" />
                    </div>
                    <div className={styles.formGrid}>
                        <div className={controls.field}>
                            <label className={controls.label}>{t("partner.room.name")}</label>
                            <input className={controls.input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label}>{t("admin.rooms.price")}</label>
                            <input
                                className={controls.input}
                                type="number"
                                min={0}
                                step="0.01"
                                value={form.price}
                                onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                            />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label}>{t("admin.rooms.type")}</label>
                            <select
                                className={controls.select}
                                value={form.roomTypeId || ""}
                                onChange={(e) => setForm({ ...form, roomTypeId: Number(e.target.value) })}
                            >
                                <option value="">{t("partner.room.pickType")}</option>
                                {roomTypes.map((rt) => (
                                    <option key={rt.id} value={rt.id}>
                                        {rt.roomTypeName} · {t("room.maxGuests", { count: rt.capacity })}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label}>{t("admin.rooms.thumbnailUrl")}</label>
                            <input
                                className={controls.input}
                                value={form.thumbnail}
                                onChange={(e) => setForm({ ...form, thumbnail: e.target.value })}
                            />
                        </div>
                        <div className={`${controls.field} ${styles.formGridFull}`}>
                            <label className={controls.label}>{t("partner.room.description")}</label>
                            <textarea
                                className={controls.textarea}
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                            />
                        </div>
                    </div>

                    {error && <p className={controls.error}>{error}</p>}
                    <div className={styles.formActions}>
                        <button type="button" className={controls.button} onClick={handleSave} disabled={saving}>
                            {saving ? t("common.saving") : t("common.saveChanges")}
                        </button>
                    </div>
                </div>
            )}
            {!expanded && error && <p className={controls.error}>{error}</p>}
        </div>
    );
}
