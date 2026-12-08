"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import controls from "@/styles/controls.module.css";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { AdminApiError } from "@/lib/admin/apiClient";
import { createRoomType, deleteRoomType, updateRoomType } from "@/lib/admin/resources";
import type { Amenity, Room, RoomType, RoomTypeInput, View } from "@/lib/admin/types";
import form from "../../../_components/EditForm.module.css";
import { usePartnerHotel } from "../../../_components/PartnerHotelProvider";
import styles from "../../../partner.module.css";

interface RoomTypeFormProps {
    hotelId: number;
    // null = thêm loại mới.
    roomType: RoomType | null;
    // Các phòng đang thuộc loại này (để hiện danh sách + chặn xoá).
    rooms: Room[];
    amenities: Amenity[];
    views: View[];
    // Tải lại danh sách loại phòng sau khi lưu/xoá.
    onSaved: () => Promise<void>;
    canEdit: boolean;
    canDelete: boolean;
}

const MAX_CAPACITY = 20;

const toValues = (t: RoomType | null): RoomTypeInput => ({
    roomTypeName: t?.roomTypeName ?? "",
    capacity: t?.capacity ?? 2,
    cancellationPolicy: t?.cancellationPolicy ?? true,
    allowPets: t?.allowPets ?? false,
    allowSmoking: t?.allowSmoking ?? false,
    amenityIds: (t?.amenities ?? []).map((a) => a.id).sort((a, b) => a - b),
    viewIds: (t?.views ?? []).map((v) => v.id).sort((a, b) => a - b),
});

const toggle = (ids: number[], id: number) =>
    (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]).sort((a, b) => a - b);
const sameValues = (a: RoomTypeInput, b: RoomTypeInput) => JSON.stringify(a) === JSON.stringify(b);

const POLICIES: { key: "cancellationPolicy" | "allowPets" | "allowSmoking"; labelKey: string; hintKey: string }[] = [
    { key: "cancellationPolicy", labelKey: "partner.policy.freeCancel", hintKey: "partner.roomType.freeCancelHint" },
    { key: "allowPets", labelKey: "partner.roomType.allowPets", hintKey: "partner.roomType.labelHint" },
    { key: "allowSmoking", labelKey: "partner.policy.smokingAllowed", hintKey: "partner.roomType.labelHint" },
];

// Trang thêm/sửa 1 loại phòng (/partner/room-types/new và /{id}). Mọi phòng thuộc loại này
// dùng chung sức chứa, chính sách, tiện nghi, hướng nhìn ở đây.
export default function RoomTypeForm({
    hotelId,
    roomType,
    rooms,
    amenities,
    views,
    onSaved,
    canEdit,
    canDelete,
}: RoomTypeFormProps) {
    const router = useRouter();
    const { t } = useLanguage();
    const { reload: reloadHotel } = usePartnerHotel();
    const [initial, setInitial] = useState<RoomTypeInput>(() => toValues(roomType));
    const [values, setValues] = useState<RoomTypeInput>(initial);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const dirty = !sameValues(values, initial);
    const set = (patch: Partial<RoomTypeInput>) => setValues((v) => ({ ...v, ...patch }));

    // Rời trang khi còn thay đổi chưa lưu -> trình duyệt hỏi lại.
    useEffect(() => {
        if (!dirty) return;
        const warn = (e: BeforeUnloadEvent) => e.preventDefault();
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty]);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        const input = { ...values, roomTypeName: values.roomTypeName.trim() };
        if (!input.roomTypeName) return setError(t("partner.roomType.errorName"));
        if (!(input.capacity >= 1)) return setError(t("partner.roomType.errorCapacity"));
        setError("");
        setSaving(true);
        try {
            if (roomType) {
                await updateRoomType(roomType.id, input);
                // Phòng trả kèm loại phòng -> tải lại cả hotel để danh sách phòng thấy thay đổi.
                await Promise.all([onSaved(), reloadHotel()]);
                setInitial(values);
            } else {
                const created = await createRoomType(hotelId, input);
                await onSaved();
                setInitial(values);
                router.replace(`/partner/room-types/${created.id}`);
            }
        } catch (err) {
            setError(err instanceof AdminApiError ? err.message : t("partner.roomType.saveFailed"));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!roomType) return;
        // Backend cũng chặn (409) — báo sớm cho rõ.
        if (rooms.length > 0) {
            setError(t("partner.roomType.inUse", { count: rooms.length }));
            return;
        }
        if (!confirm(t("partner.roomType.confirmDelete", { name: roomType.roomTypeName }))) return;
        try {
            await deleteRoomType(roomType.id);
            setInitial(values);
            await onSaved();
            router.push("/partner/room-types");
        } catch (err) {
            setError(err instanceof AdminApiError ? err.message : t("partner.roomType.deleteFailed"));
        }
    };

    return (
        <form onSubmit={handleSubmit}>
            <Link href="/partner/room-types" className={form.back}>
                {t("partner.roomType.backToList")}
            </Link>

            <header className={styles.header}>
                <div>
                    <h1 className={styles.title}>{roomType ? roomType.roomTypeName : t("partner.roomType.addTitle")}</h1>
                    <p className={styles.subtitle}>
                        {roomType
                            ? t("partner.roomType.numbered", { id: roomType.id, count: rooms.length })
                            : t("partner.roomTypes.subtitle")}
                    </p>
                </div>
                {roomType && canDelete && (
                    <div className={form.headerActions}>
                        <button type="button" className={styles.dangerButton} onClick={handleDelete}>
                            {t("partner.roomType.delete")}
                        </button>
                    </div>
                )}
            </header>

            <div className={form.columns}>
                <fieldset className={`${styles.fieldset} ${form.main}`} disabled={!canEdit}>
                    <section className={styles.card}>
                        <h2 className={styles.cardTitle}>{t("partner.hotel.basicInfo")}</h2>
                        <div className={styles.formGrid}>
                            <div className={controls.field}>
                                <label className={controls.label} htmlFor="type-name">
                                    {t("partner.roomType.name")}
                                </label>
                                <input
                                    id="type-name"
                                    className={controls.input}
                                    placeholder={t("partner.roomType.namePlaceholder")}
                                    maxLength={100}
                                    value={values.roomTypeName}
                                    onChange={(e) => set({ roomTypeName: e.target.value })}
                                />
                            </div>
                            <div className={controls.field}>
                                <label className={controls.label} htmlFor="type-capacity">
                                    {t("partner.roomType.maxGuests")}
                                </label>
                                <div className={form.stepper}>
                                    <button
                                        type="button"
                                        aria-label={t("partner.roomType.decreaseGuests")}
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
                                        aria-label={t("partner.roomType.increaseGuests")}
                                        onClick={() => set({ capacity: Math.min(MAX_CAPACITY, values.capacity + 1) })}
                                        disabled={values.capacity >= MAX_CAPACITY}
                                    >
                                        +
                                    </button>
                                </div>
                            </div>
                        </div>
                    </section>

                    <CheckTiles
                        title={t("partner.col.amenities")}
                        items={amenities}
                        selected={values.amenityIds}
                        onToggle={(id) => set({ amenityIds: toggle(values.amenityIds, id) })}
                    />
                    <CheckTiles
                        title={t("partner.room.views")}
                        items={views}
                        selected={values.viewIds}
                        onToggle={(id) => set({ viewIds: toggle(values.viewIds, id) })}
                    />
                </fieldset>

                <div className={form.side}>
                    <section className={styles.card}>
                        <h2 className={styles.cardTitle} id="type-policies">
                            {t("partner.room.policies")}
                        </h2>
                        <fieldset className={styles.fieldset} disabled={!canEdit} aria-labelledby="type-policies">
                            {POLICIES.map((p) => (
                                <label key={p.key} className={form.switchRow}>
                                    <span>
                                        <span className={form.switchLabel}>{t(p.labelKey)}</span>
                                        <span className={form.hint}>{t(p.hintKey)}</span>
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
                            <h2 className={styles.cardTitle}>{t("partner.roomType.roomsOfType")}</h2>
                            {rooms.length === 0 ? (
                                <p className={styles.muted}>{t("partner.rooms.empty")}</p>
                            ) : (
                                rooms.map((r) => (
                                    <div key={r.id} className={styles.lineRow}>
                                        <Link href={`/partner/rooms/${r.id}`} className={styles.link}>
                                            {r.name}
                                        </Link>
                                    </div>
                                ))
                            )}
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
                            {dirty ? t("partner.form.unsaved") : roomType ? t("partner.form.allSaved") : ""}
                        </span>
                    )}
                    <div className={form.saveActions}>
                        {roomType && dirty && (
                            <button type="button" className={controls.buttonGhost} onClick={() => setValues(initial)}>
                                {t("partner.form.discard")}
                            </button>
                        )}
                        <button type="submit" className={controls.button} disabled={saving || (roomType !== null && !dirty)}>
                            {saving ? t("common.saving") : roomType ? t("partner.form.saveChanges") : t("partner.roomType.create")}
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

// Lưới ô tick to, dễ bấm — dùng cho tiện nghi và hướng nhìn.
function CheckTiles({ title, items, selected, onToggle }: CheckTilesProps) {
    const { t } = useLanguage();
    return (
        <section className={styles.card}>
            <div className={styles.cardHead}>
                <h2 className={styles.cardTitle}>{title}</h2>
                <span className={form.hint}>
                    {t("partner.roomType.selected", { count: selected.length, total: items.length })}
                </span>
            </div>
            {items.length === 0 ? (
                <p className={styles.muted}>{t("partner.roomType.loadingList")}</p>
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
