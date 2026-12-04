"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import controls from "@/styles/controls.module.css";
import { AdminApiError } from "@/lib/admin/apiClient";
import type { Amenity, ManagerRoomType, ManagerRoomTypeInput } from "@/lib/admin/types";
import { createMyRoomType, deleteMyRoomType, updateMyRoomType } from "@/lib/partner/resources";
import form from "../../../_components/EditForm.module.css";
import styles from "../../../partner.module.css";

interface RoomTypeFormProps {
    // null = thêm loại mới.
    roomType: ManagerRoomType | null;
    // Tiện nghi scope ROOM.
    amenities: Amenity[];
    // Tải lại danh sách loại phòng sau khi lưu/xoá.
    onSaved: () => Promise<void>;
    canEdit: boolean;
    canDelete: boolean;
}

const MAX_CAPACITY = 20;

// Ảnh nhập dạng textarea, mỗi dòng 1 URL (backend tự bỏ dòng trống/trùng).
interface RoomTypeValues extends Omit<ManagerRoomTypeInput, "images"> {
    imagesText: string;
}

const toValues = (t: ManagerRoomType | null): RoomTypeValues => ({
    name: t?.name ?? "",
    price: t?.price ?? 0,
    capacity: t?.capacity ?? 2,
    cancellationPolicy: t?.cancellationPolicy ?? true,
    allowPets: t?.allowPets ?? false,
    allowSmoking: t?.allowSmoking ?? false,
    description: t?.description ?? "",
    thumbnail: t?.thumbnail ?? "",
    imagesText: (t?.images ?? []).join("\n"),
    amenityIds: (t?.amenities ?? []).map((a) => a.id).sort((a, b) => a - b),
});

const toInput = ({ imagesText, ...v }: RoomTypeValues): ManagerRoomTypeInput => ({
    ...v,
    name: v.name.trim(),
    description: v.description.trim(),
    thumbnail: v.thumbnail.trim(),
    images: imagesText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
});

const toggle = (ids: number[], id: number) =>
    (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]).sort((a, b) => a - b);
const sameValues = (a: RoomTypeValues, b: RoomTypeValues) => JSON.stringify(a) === JSON.stringify(b);

const POLICIES: { key: "cancellationPolicy" | "allowPets" | "allowSmoking"; label: string; hint: string }[] = [
    { key: "cancellationPolicy", label: "Huỷ miễn phí", hint: "Khách huỷ đặt phòng không mất phí" },
    { key: "allowPets", label: "Cho mang thú cưng", hint: "Hiện nhãn trên trang phòng" },
    { key: "allowSmoking", label: "Cho hút thuốc", hint: "Hiện nhãn trên trang phòng" },
];

// Trang thêm/sửa 1 loại phòng (/partner/room-types/new và /{id}). Mọi phòng thuộc loại này
// dùng chung giá, sức chứa, chính sách, mô tả, ảnh, tiện nghi ở đây (hướng nhìn đặt ở từng phòng).
export default function RoomTypeForm({ roomType, amenities, onSaved, canEdit, canDelete }: RoomTypeFormProps) {
    const router = useRouter();
    const [initial, setInitial] = useState<RoomTypeValues>(() => toValues(roomType));
    const [values, setValues] = useState<RoomTypeValues>(initial);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const dirty = !sameValues(values, initial);
    const set = (patch: Partial<RoomTypeValues>) => setValues((v) => ({ ...v, ...patch }));

    // Rời trang khi còn thay đổi chưa lưu -> trình duyệt hỏi lại.
    useEffect(() => {
        if (!dirty) return;
        const warn = (e: BeforeUnloadEvent) => e.preventDefault();
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty]);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        const input = toInput(values);
        if (!input.name) return setError("Nhập tên loại phòng");
        if (!(input.price > 0)) return setError("Nhập giá mỗi đêm lớn hơn 0");
        if (!(input.capacity >= 1 && input.capacity <= MAX_CAPACITY)) {
            return setError(`Số khách tối đa từ 1 đến ${MAX_CAPACITY}`);
        }
        setError("");
        setSaving(true);
        try {
            if (roomType) {
                await updateMyRoomType(roomType.id, input);
                await onSaved();
                setInitial(values);
            } else {
                const created = await createMyRoomType(input);
                await onSaved();
                setInitial(values);
                router.replace(`/partner/room-types/${created.id}`);
            }
        } catch (err) {
            setError(err instanceof AdminApiError ? err.message : "Lưu loại phòng thất bại");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!roomType) return;
        // Backend cũng chặn (409) — báo sớm bằng tiếng Việt cho rõ.
        if (roomType.totalRooms > 0) {
            setError(`Còn ${roomType.totalRooms} phòng thuộc loại này — chuyển các phòng sang loại khác hoặc xoá chúng trước.`);
            return;
        }
        if (!confirm(`Xoá loại phòng "${roomType.name}"?`)) return;
        try {
            await deleteMyRoomType(roomType.id);
            setInitial(values);
            // Không gọi onSaved ở đây: trang này sẽ loé "Không tìm thấy loại phòng" trước khi
            // chuyển trang. Trang danh sách tự tải lại khi mở.
            router.push("/partner/room-types");
        } catch (err) {
            setError(err instanceof AdminApiError ? err.message : "Xoá loại phòng thất bại");
        }
    };

    return (
        <form onSubmit={handleSubmit}>
            <Link href="/partner/room-types" className={form.back}>
                ← Danh sách loại phòng
            </Link>

            <header className={styles.header}>
                <div>
                    <h1 className={styles.title}>{roomType ? roomType.name : "Thêm loại phòng"}</h1>
                    <p className={styles.subtitle}>
                        {roomType
                            ? `Loại phòng #${roomType.id} · ${roomType.totalRooms} phòng`
                            : "Mọi phòng thuộc loại này dùng chung giá, sức chứa, chính sách, mô tả, ảnh và tiện nghi."}
                    </p>
                </div>
                {roomType && canDelete && (
                    <div className={form.headerActions}>
                        <button type="button" className={styles.dangerButton} onClick={handleDelete}>
                            Xoá loại phòng
                        </button>
                    </div>
                )}
            </header>

            <div className={form.columns}>
                <fieldset className={`${styles.fieldset} ${form.main}`} disabled={!canEdit}>
                    <section className={styles.card}>
                        <h2 className={styles.cardTitle}>Thông tin cơ bản</h2>
                        <div className={styles.formGrid}>
                            <div className={controls.field}>
                                <label className={controls.label} htmlFor="type-name">
                                    Tên loại phòng
                                </label>
                                <input
                                    id="type-name"
                                    className={controls.input}
                                    placeholder="vd. Deluxe hướng biển"
                                    maxLength={100}
                                    value={values.name}
                                    onChange={(e) => set({ name: e.target.value })}
                                />
                            </div>
                            <div className={controls.field}>
                                <label className={controls.label} htmlFor="type-capacity">
                                    Số khách tối đa / phòng
                                </label>
                                <div className={form.stepper}>
                                    <button
                                        type="button"
                                        aria-label="Giảm số khách"
                                        onClick={() => set({ capacity: Math.max(1, values.capacity - 1) })}
                                        disabled={values.capacity <= 1}
                                    >
                                        −
                                    </button>
                                    <input
                                        id="type-capacity"
                                        type="number"
                                        min={1}
                                        max={MAX_CAPACITY}
                                        value={values.capacity || ""}
                                        onChange={(e) => set({ capacity: Number(e.target.value) })}
                                    />
                                    <button
                                        type="button"
                                        aria-label="Tăng số khách"
                                        onClick={() => set({ capacity: Math.min(MAX_CAPACITY, values.capacity + 1) })}
                                        disabled={values.capacity >= MAX_CAPACITY}
                                    >
                                        +
                                    </button>
                                </div>
                            </div>
                            <div className={controls.field}>
                                <label className={controls.label} htmlFor="type-price">
                                    Giá mỗi đêm
                                </label>
                                <div className={form.priceField}>
                                    <input
                                        id="type-price"
                                        type="number"
                                        min={0}
                                        step={1000}
                                        value={values.price || ""}
                                        onChange={(e) => set({ price: Number(e.target.value) })}
                                    />
                                    <span>₫ / đêm</span>
                                </div>
                            </div>
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label} htmlFor="type-description">
                                Mô tả
                            </label>
                            <textarea
                                id="type-description"
                                rows={5}
                                maxLength={2000}
                                className={`${controls.textarea} ${form.description}`}
                                value={values.description}
                                onChange={(e) => set({ description: e.target.value })}
                            />
                            <span className={form.hint}>Khách thấy đoạn này ở trang chi tiết phòng.</span>
                        </div>
                    </section>

                    <section className={styles.card}>
                        <h2 className={styles.cardTitle}>Ảnh</h2>
                        <div className={controls.field}>
                            <label className={controls.label} htmlFor="type-thumbnail">
                                URL ảnh đại diện
                            </label>
                            <input
                                id="type-thumbnail"
                                className={controls.input}
                                maxLength={500}
                                value={values.thumbnail}
                                onChange={(e) => set({ thumbnail: e.target.value })}
                            />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label} htmlFor="type-images">
                                Ảnh khác
                            </label>
                            <textarea
                                id="type-images"
                                rows={4}
                                className={controls.textarea}
                                placeholder="Mỗi dòng 1 URL, tối đa 20 ảnh"
                                value={values.imagesText}
                                onChange={(e) => set({ imagesText: e.target.value })}
                            />
                        </div>
                    </section>

                    <CheckTiles
                        title="Tiện nghi"
                        items={amenities}
                        selected={values.amenityIds}
                        onToggle={(id) => set({ amenityIds: toggle(values.amenityIds, id) })}
                    />
                </fieldset>

                <div className={form.side}>
                    <section className={styles.card}>
                        <h2 className={styles.cardTitle} id="type-policies">
                            Chính sách
                        </h2>
                        <fieldset className={styles.fieldset} disabled={!canEdit} aria-labelledby="type-policies">
                            {POLICIES.map((p) => (
                                <label key={p.key} className={form.switchRow}>
                                    <span>
                                        <span className={form.switchLabel}>{p.label}</span>
                                        <span className={form.hint}>{p.hint}</span>
                                    </span>
                                    <input
                                        type="checkbox"
                                        role="switch"
                                        className={form.switch}
                                        checked={values[p.key]}
                                        onChange={(e) => set({ [p.key]: e.target.checked })}
                                    />
                                </label>
                            ))}
                        </fieldset>
                    </section>

                    {roomType && (
                        <section className={styles.card}>
                            <h2 className={styles.cardTitle}>Phòng thuộc loại này</h2>
                            <dl className={form.summary}>
                                <dt>Số phòng</dt>
                                <dd>{roomType.totalRooms}</dd>
                                <dt>Hướng nhìn</dt>
                                <dd>{roomType.views.map((v) => v.name).join(", ") || "—"}</dd>
                            </dl>
                        </section>
                    )}
                </div>
            </div>

            {canEdit && (
                <div className={form.saveBar}>
                    {error ? (
                        <span className={form.error} role="alert">
                            {error}
                        </span>
                    ) : (
                        <span className={dirty ? form.dirty : form.clean}>
                            {dirty ? "● Có thay đổi chưa lưu" : roomType ? "Đã lưu mọi thay đổi" : ""}
                        </span>
                    )}
                    <div className={form.saveActions}>
                        {roomType && dirty && (
                            <button type="button" className={controls.buttonGhost} onClick={() => setValues(initial)}>
                                Huỷ thay đổi
                            </button>
                        )}
                        <button type="submit" className={controls.button} disabled={saving || (roomType !== null && !dirty)}>
                            {saving ? "Đang lưu..." : roomType ? "Lưu thay đổi" : "Tạo loại phòng"}
                        </button>
                    </div>
                </div>
            )}
            {!canEdit && error && <p className={controls.error}>{error}</p>}
        </form>
    );
}

interface CheckTilesProps {
    title: string;
    items: { id: number; name: string }[];
    selected: number[];
    onToggle: (id: number) => void;
}

// Lưới ô tick to, dễ bấm — dùng cho tiện nghi.
function CheckTiles({ title, items, selected, onToggle }: CheckTilesProps) {
    return (
        <section className={styles.card}>
            <div className={styles.cardHead}>
                <h2 className={styles.cardTitle}>{title}</h2>
                <span className={form.hint}>
                    {selected.length} / {items.length} đã chọn
                </span>
            </div>
            {items.length === 0 ? (
                <p className={styles.muted}>Đang tải danh sách...</p>
            ) : (
                <div className={form.tiles}>
                    {items.map((item) => {
                        const checked = selected.includes(item.id);
                        return (
                            <label key={item.id} className={checked ? form.tileOn : form.tile}>
                                <input type="checkbox" checked={checked} onChange={() => onToggle(item.id)} />
                                {item.name}
                            </label>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
