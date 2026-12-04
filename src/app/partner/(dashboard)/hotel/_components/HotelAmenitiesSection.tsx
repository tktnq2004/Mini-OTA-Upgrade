"use client";

import { useEffect, useState } from "react";
import controls from "@/styles/controls.module.css";
import { AdminApiError } from "@/lib/admin/apiClient";
import type { Amenity } from "@/lib/admin/types";
import { listHotelScopeAmenities, updateMyHotelAmenities } from "@/lib/partner/resources";
import form from "../../../_components/EditForm.module.css";
import styles from "../../../partner.module.css";

interface HotelAmenitiesSectionProps {
    // Tiện nghi đang gán cho hotel (GET /hotels/{id} -> amenities).
    current: Amenity[];
    canEdit: boolean;
}

const sorted = (ids: number[]) => [...ids].sort((a, b) => a - b);

// Tiện nghi chung của khách sạn (scope HOTEL: hồ bơi, bãi đỗ xe…) — khác tiện nghi trong phòng
// (scope ROOM, đặt ở loại phòng). Lưu = PUT /api/manager/hotel/amenities, thay TOÀN BỘ danh sách.
export default function HotelAmenitiesSection({ current, canEdit }: HotelAmenitiesSectionProps) {
    const [catalog, setCatalog] = useState<Amenity[] | null>(null);
    const [initial, setInitial] = useState(() => sorted(current.map((a) => a.id)));
    const [selected, setSelected] = useState(initial);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const dirty = JSON.stringify(selected) !== JSON.stringify(initial);

    useEffect(() => {
        listHotelScopeAmenities()
            .then(setCatalog)
            .catch(() => setCatalog([]));
    }, []);

    const toggle = (id: number) => {
        setSaved(false);
        setSelected((ids) => sorted(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
    };

    const save = async () => {
        setError("");
        setSaving(true);
        try {
            const result = await updateMyHotelAmenities(selected);
            const ids = sorted(result.map((a) => a.id));
            setInitial(ids);
            setSelected(ids);
            setSaved(true);
        } catch (err) {
            setError(err instanceof AdminApiError ? err.message : "Lưu tiện nghi thất bại");
        } finally {
            setSaving(false);
        }
    };

    return (
        <section className={styles.card}>
            <div className={styles.cardHead}>
                <h2 className={styles.cardTitle}>Tiện nghi khách sạn</h2>
                <span className={form.hint}>
                    {selected.length} / {catalog?.length ?? 0} đã chọn
                </span>
            </div>
            <p className={styles.muted}>Tiện nghi dùng chung cả khách sạn. Tiện nghi trong phòng đặt ở từng loại phòng.</p>
            {catalog === null ? (
                <p className={styles.muted}>Đang tải danh sách...</p>
            ) : catalog.length === 0 ? (
                <p className={styles.muted}>Chưa có tiện nghi khách sạn nào trong danh mục.</p>
            ) : (
                <fieldset className={styles.fieldset} disabled={!canEdit}>
                    <div className={form.tiles}>
                        {catalog.map((a) => {
                            const checked = selected.includes(a.id);
                            return (
                                <label key={a.id} className={checked ? form.tileOn : form.tile}>
                                    <input type="checkbox" checked={checked} onChange={() => toggle(a.id)} />
                                    {a.name}
                                </label>
                            );
                        })}
                    </div>
                </fieldset>
            )}
            {error && <p className={controls.error}>{error}</p>}
            {canEdit && (
                <div className={styles.actionsEnd}>
                    {saved && !dirty && <span className={styles.muted}>Đã lưu</span>}
                    <button type="button" className={controls.button} disabled={saving || !dirty} onClick={save}>
                        {saving ? "Đang lưu..." : "Lưu tiện nghi"}
                    </button>
                </div>
            )}
        </section>
    );
}
