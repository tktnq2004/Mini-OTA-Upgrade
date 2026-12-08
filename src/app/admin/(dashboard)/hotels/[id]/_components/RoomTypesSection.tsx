"use client";

import { useState } from "react";
import controls from "@/styles/controls.module.css";
import styles from "@/components/admin/adminPage.module.css";
import ChipPicker from "@/components/admin/ChipPicker";
import { AdminApiError } from "@/lib/admin/apiClient";
import { createRoomType, deleteRoomType, updateRoomType } from "@/lib/admin/resources";
import type { Amenity, Room, RoomType, RoomTypeInput, View } from "@/lib/admin/types";
import { roomTypePolicyKeys } from "@/lib/hotels/roomType";
import { useLanguage } from "@/components/i18n/LanguageProvider";

interface RoomTypesSectionProps {
    hotelId: number;
    roomTypes: RoomType[];
    rooms: Room[];
    amenities: Amenity[];
    views: View[];
    onChanged: () => void;
}

const EMPTY_TYPE: RoomTypeInput = {
    roomTypeName: "",
    capacity: 2,
    allowSmoking: false,
    allowPets: false,
    cancellationPolicy: true,
    amenityIds: [],
    viewIds: [],
};

const toInput = (rt: RoomType): RoomTypeInput => ({
    roomTypeName: rt.roomTypeName,
    capacity: rt.capacity,
    allowSmoking: rt.allowSmoking,
    allowPets: rt.allowPets,
    cancellationPolicy: rt.cancellationPolicy,
    amenityIds: rt.amenities.map((a) => a.id),
    viewIds: rt.views.map((v) => v.id),
});

// Loại phòng của 1 hotel (mỗi hotel tự định nghĩa). Sức chứa, chính sách, tiện nghi, hướng
// nhìn đặt ở đây và áp cho mọi phòng cùng loại. Xoá loại còn phòng bị chặn.
export default function RoomTypesSection({ hotelId, roomTypes, rooms, amenities, views, onChanged }: RoomTypesSectionProps) {
    // "new" = đang thêm, số = đang sửa loại có id đó, null = không mở editor nào.
    const [editing, setEditing] = useState<"new" | number | null>(null);
    const [error, setError] = useState("");
    const { t } = useLanguage();

    const roomCount = (typeId: number) => rooms.filter((r) => r.roomType?.id === typeId).length;

    const handleDelete = async (rt: RoomType) => {
        const count = roomCount(rt.id);
        if (count > 0) {
            setError(t("admin.roomTypes.inUse", { name: rt.roomTypeName, count }));
            return;
        }
        if (!confirm(t("partner.roomType.confirmDelete", { name: rt.roomTypeName }))) return;
        setError("");
        try {
            await deleteRoomType(rt.id);
            onChanged();
        } catch (e) {
            setError(e instanceof AdminApiError ? e.message : t("partner.roomType.deleteFailed"));
        }
    };

    const handleSaved = () => {
        setEditing(null);
        onChanged();
    };

    return (
        <div>
            <div className={styles.pageHeader}>
                <h2 className={styles.cardTitle} style={{ margin: 0 }}>
                    {t("admin.roomTypes.heading", { count: roomTypes.length })}
                </h2>
                <button
                    type="button"
                    className={controls.button}
                    onClick={() => setEditing((v) => (v === "new" ? null : "new"))}
                >
                    {editing === "new" ? t("common.close") : t("partner.roomType.addTitle")}
                </button>
            </div>

            {error && <p className={controls.error}>{error}</p>}

            <div className={styles.stack}>
                {editing === "new" && (
                    <RoomTypeEditor
                        key="new"
                        hotelId={hotelId}
                        roomType={null}
                        amenities={amenities}
                        views={views}
                        onSaved={handleSaved}
                        onCancel={() => setEditing(null)}
                    />
                )}
                {roomTypes.map((rt) =>
                    editing === rt.id ? (
                        <RoomTypeEditor
                            key={rt.id}
                            hotelId={hotelId}
                            roomType={rt}
                            amenities={amenities}
                            views={views}
                            onSaved={handleSaved}
                            onCancel={() => setEditing(null)}
                        />
                    ) : (
                        <div key={rt.id} className={styles.card}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                                <div>
                                    <strong>
                                        #{rt.id} — {rt.roomTypeName}
                                    </strong>
                                    <div style={{ fontSize: 12.5, color: "var(--color-text-muted)" }}>
                                        {t("room.maxGuests", { count: rt.capacity })} · {roomTypePolicyKeys(rt).map((k) => t(k)).join(" · ")} · {t("admin.roomTypes.roomCount", { count: roomCount(rt.id) })}
                                    </div>
                                </div>
                                <div className={styles.rowActions}>
                                    <button type="button" className={styles.linkButton} onClick={() => setEditing(rt.id)}>
                                        {t("common.edit")}
                                    </button>
                                    <button type="button" className={styles.linkButtonDanger} onClick={() => handleDelete(rt)}>
                                        {t("common.delete")}
                                    </button>
                                </div>
                            </div>
                            <div className={styles.chipRow} style={{ marginTop: 10 }}>
                                {[...rt.amenities, ...rt.views].map((item) => (
                                    <span key={`${item.id}-${item.name}`} className={styles.chip}>
                                        {item.name}
                                    </span>
                                ))}
                                {rt.amenities.length + rt.views.length === 0 && (
                                    <span style={{ fontSize: 12, color: "var(--color-text-faint)" }}>{t("admin.roomTypes.noChips")}</span>
                                )}
                            </div>
                        </div>
                    )
                )}
                {roomTypes.length === 0 && editing !== "new" && (
                    <p className={styles.emptyState}>{t("partner.roomTypes.empty")}</p>
                )}
            </div>
        </div>
    );
}

interface RoomTypeEditorProps {
    hotelId: number;
    roomType: RoomType | null;
    amenities: Amenity[];
    views: View[];
    onSaved: () => void;
    onCancel: () => void;
}

function RoomTypeEditor({ hotelId, roomType, amenities, views, onSaved, onCancel }: RoomTypeEditorProps) {
    const [form, setForm] = useState<RoomTypeInput>(() => (roomType ? toInput(roomType) : EMPTY_TYPE));
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const { t } = useLanguage();

    const toggle = (ids: number[], id: number) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const input = { ...form, roomTypeName: form.roomTypeName.trim() };
        if (!input.roomTypeName) return setError(t("partner.roomType.errorName"));
        if (!(input.capacity >= 1)) return setError(t("admin.roomTypes.errorCapacity"));
        setError("");
        setSaving(true);
        try {
            if (roomType) await updateRoomType(roomType.id, input);
            else await createRoomType(hotelId, input);
            onSaved();
        } catch (err) {
            setError(err instanceof AdminApiError ? err.message : t("partner.roomType.saveFailed"));
        } finally {
            setSaving(false);
        }
    };

    return (
        <form className={styles.card} onSubmit={handleSubmit}>
            <h2 className={styles.cardTitle}>{roomType ? t("admin.roomTypes.editTitle", { id: roomType.id }) : t("partner.roomType.addTitle")}</h2>
            <div className={styles.formGrid}>
                <div className={controls.field}>
                    <label className={controls.label}>{t("partner.roomType.name")}</label>
                    <input
                        className={controls.input}
                        maxLength={100}
                        value={form.roomTypeName}
                        onChange={(e) => setForm({ ...form, roomTypeName: e.target.value })}
                    />
                </div>
                <div className={controls.field}>
                    <label className={controls.label}>{t("admin.roomTypes.capacity")}</label>
                    <input
                        className={controls.input}
                        type="number"
                        min={1}
                        value={form.capacity || ""}
                        onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })}
                    />
                </div>
                <label className={styles.checkRow}>
                    <input
                        type="checkbox"
                        checked={form.cancellationPolicy}
                        onChange={(e) => setForm({ ...form, cancellationPolicy: e.target.checked })}
                    />
                    {t("partner.policy.freeCancel")}
                </label>
                <label className={styles.checkRow}>
                    <input type="checkbox" checked={form.allowPets} onChange={(e) => setForm({ ...form, allowPets: e.target.checked })} />
                    {t("admin.roomTypes.allowPets")}
                </label>
                <label className={styles.checkRow}>
                    <input
                        type="checkbox"
                        checked={form.allowSmoking}
                        onChange={(e) => setForm({ ...form, allowSmoking: e.target.checked })}
                    />
                    {t("admin.roomTypes.allowSmoking")}
                </label>
                <div className={`${controls.field} ${styles.formGridFull}`}>
                    <label className={controls.label}>{t("admin.amenities.title")}</label>
                    <ChipPicker
                        items={amenities}
                        selectedIds={form.amenityIds}
                        onToggle={(id) => setForm({ ...form, amenityIds: toggle(form.amenityIds, id) })}
                    />
                </div>
                <div className={`${controls.field} ${styles.formGridFull}`}>
                    <label className={controls.label}>{t("admin.views.title")}</label>
                    <ChipPicker
                        items={views}
                        selectedIds={form.viewIds}
                        onToggle={(id) => setForm({ ...form, viewIds: toggle(form.viewIds, id) })}
                    />
                </div>
            </div>
            {error && <p className={controls.error}>{error}</p>}
            <div className={styles.formActions}>
                <button type="button" className={controls.buttonGhost} onClick={onCancel}>
                    {t("common.cancel")}
                </button>
                <button type="submit" className={controls.button} disabled={saving}>
                    {saving ? t("common.saving") : roomType ? t("admin.roomTypes.save") : t("partner.roomType.create")}
                </button>
            </div>
        </form>
    );
}
