"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import controls from "@/styles/controls.module.css";
import DiscountTag from "@/components/DiscountTag/DiscountTag";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import MediaGallery from "@/components/media/MediaGallery";
import ThumbnailUploader from "@/components/media/ThumbnailUploader";
import { AdminApiError, conflictLines } from "@/lib/admin/apiClient";
import { createRoom, deleteRoom, updateRoom } from "@/lib/admin/resources";
import type { Discount, Room, RoomType } from "@/lib/admin/types";
import { formatDateVn } from "@/lib/format";
import { roomTypePolicyKeys } from "@/lib/hotels/roomType";
import form from "../../../_components/EditForm.module.css";
import { usePartnerHotel } from "../../../_components/PartnerHotelProvider";
import styles from "../../../partner.module.css";

interface RoomFormProps {
    hotelId: number;
    // null = thêm phòng mới.
    room: Room | null;
    // Loại phòng của hotel; null = đang tải.
    roomTypes: RoomType[] | null;
    // Khuyến mãi đang áp cho phòng này (chỉ hiển thị; sửa ở trang Giảm giá).
    discounts: Discount[];
    canEdit: boolean;
    canDelete: boolean;
}

// Sức chứa, chính sách, tiện nghi, hướng nhìn thuộc loại phòng (sửa ở /partner/room-types);
// phòng chỉ còn tên, loại, mô tả, giá, ảnh.
interface RoomValues {
    name: string;
    description: string;
    price: number;
    // 0 = chưa chọn.
    roomTypeId: number;
}

const toValues = (room: Room | null): RoomValues => ({
    name: room?.name ?? "",
    description: room?.description ?? "",
    price: room?.price ?? 0,
    roomTypeId: room?.roomType?.id ?? 0,
});

const sameValues = (a: RoomValues, b: RoomValues) => JSON.stringify(a) === JSON.stringify(b);

// Trang thêm/sửa 1 phòng (/partner/rooms/new và /partner/rooms/{id}): cột chính là thông
// tin + giá, cột phụ là ảnh + tóm tắt loại phòng + khuyến mãi; thanh lưu dính đáy trang.
export default function RoomForm({ hotelId, room, roomTypes, discounts, canEdit, canDelete }: RoomFormProps) {
    const router = useRouter();
    const { t, language } = useLanguage();
    const { reload } = usePartnerHotel();
    const [initial, setInitial] = useState<RoomValues>(() => toValues(room));
    const [values, setValues] = useState<RoomValues>(initial);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const dirty = !sameValues(values, initial);
    const set = (patch: Partial<RoomValues>) => setValues((v) => ({ ...v, ...patch }));
    const selectedType = roomTypes?.find((rt) => rt.id === values.roomTypeId) ?? null;

    // Rời trang khi còn thay đổi chưa lưu -> trình duyệt hỏi lại.
    useEffect(() => {
        if (!dirty) return;
        const warn = (e: BeforeUnloadEvent) => e.preventDefault();
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty]);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!values.name.trim()) return setError(t("partner.room.errorName"));
        if (!(values.price > 0)) return setError(t("partner.room.errorPrice"));
        if (!values.roomTypeId) return setError(t("partner.room.errorType"));
        setError("");
        setSaving(true);
        const fields = {
            name: values.name.trim(),
            description: values.description,
            price: values.price,
            roomTypeId: values.roomTypeId,
        };
        try {
            if (room) {
                await updateRoom({ roomId: room.id, ...fields });
                await reload();
                setInitial(values);
            } else {
                const created = await createRoom({ hotelId, thumbnail: "", ...fields });
                await reload();
                // Mở ngay trang sửa của phòng mới để tải ảnh (cần id phòng).
                setInitial(values);
                router.replace(`/partner/rooms/${created.id}`);
            }
        } catch (err) {
            setError(err instanceof AdminApiError ? err.message : t("partner.room.saveFailed"));
        } finally {
            setSaving(false);
        }
    };

    // Panorama của phòng đang được hotspot ở nơi khác trỏ tới -> backend trả 409 kèm danh
    // sách; hỏi lại rồi mới xoá kèm (giống trang admin).
    const handleDelete = async () => {
        if (!room) return;
        if (!confirm(t("partner.room.confirmDelete", { name: room.name }))) return;
        const done = async () => {
            setInitial(values);
            await reload();
            router.push("/partner/rooms");
        };
        try {
            await deleteRoom(room.id);
            await done();
        } catch (err) {
            if (err instanceof AdminApiError && err.status === 409) {
                const proceed = confirm(
                    t("partner.room.confirmDeleteLinked", {
                        name: room.name,
                        links: conflictLines(err)
                            .map((line) => `• ${line}`)
                            .join("\n"),
                    })
                );
                if (!proceed) return;
                try {
                    await deleteRoom(room.id, true);
                    await done();
                } catch (err2) {
                    setError(err2 instanceof AdminApiError ? err2.message : t("partner.room.deleteFailed"));
                }
                return;
            }
            setError(err instanceof AdminApiError ? err.message : t("partner.room.deleteFailed"));
        }
    };

    return (
        <form onSubmit={handleSubmit}>
            <Link href="/partner/rooms" className={form.back}>
                {t("partner.room.backToList")}
            </Link>

            <header className={styles.header}>
                <div>
                    <h1 className={styles.title}>{room ? room.name : t("partner.room.addTitle")}</h1>
                    <p className={styles.subtitle}>
                        {room
                            ? `${t("partner.room.numbered", { id: room.id })}${
                                  room.updatedAt
                                      ? ` · ${t("partner.room.updatedOn", { date: formatDateVn(room.updatedAt, language) })}`
                                      : ""
                              }`
                            : t("partner.room.addHint")}
                    </p>
                </div>
                {room && (
                    <div className={form.headerActions}>
                        <Link
                            href={`/hotel/${hotelId}/room/${room.id}`}
                            target="_blank"
                            rel="noopener"
                            className={controls.buttonGhost}
                        >
                            {t("partner.room.viewAsGuest")}
                        </Link>
                        {canDelete && (
                            <button type="button" className={styles.dangerButton} onClick={handleDelete}>
                                {t("partner.room.delete")}
                            </button>
                        )}
                    </div>
                )}
            </header>

            <div className={form.columns}>
                <fieldset className={`${styles.fieldset} ${form.main}`} disabled={!canEdit}>
                    <section className={styles.card}>
                        <h2 className={styles.cardTitle}>{t("partner.hotel.basicInfo")}</h2>
                        <div className={controls.field}>
                            <label className={controls.label} htmlFor="room-name">
                                {t("partner.room.name")}
                            </label>
                            <input
                                id="room-name"
                                className={controls.input}
                                value={values.name}
                                onChange={(e) => set({ name: e.target.value })}
                            />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label} htmlFor="room-type">
                                {t("partner.nav.roomTypes")}
                            </label>
                            <select
                                id="room-type"
                                className={controls.select}
                                value={values.roomTypeId || ""}
                                onChange={(e) => set({ roomTypeId: Number(e.target.value) })}
                            >
                                <option value="">{roomTypes === null ? t("common.loading") : t("partner.room.pickType")}</option>
                                {(roomTypes ?? []).map((rt) => (
                                    <option key={rt.id} value={rt.id}>
                                        {rt.roomTypeName} · {t("room.maxGuests", { count: rt.capacity })}
                                    </option>
                                ))}
                            </select>
                            {roomTypes?.length === 0 ? (
                                <span className={form.hint}>
                                    {t("partner.room.noTypesPrefix")}{" "}
                                    <Link href="/partner/room-types/new" className={styles.link}>
                                        {t("partner.room.noTypesLink")}
                                    </Link>{" "}
                                    {t("partner.room.noTypesSuffix")}
                                </span>
                            ) : (
                                <span className={form.hint}>{t("partner.room.typeHint")}</span>
                            )}
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label} htmlFor="room-description">
                                {t("partner.room.description")}
                            </label>
                            <textarea
                                id="room-description"
                                rows={6}
                                className={`${controls.textarea} ${form.description}`}
                                value={values.description}
                                onChange={(e) => set({ description: e.target.value })}
                            />
                            <span className={form.hint}>{t("partner.room.descriptionHint")}</span>
                        </div>
                    </section>

                    <section className={styles.card}>
                        <h2 className={styles.cardTitle}>{t("partner.room.price")}</h2>
                        <div className={controls.field}>
                            <label className={controls.label} htmlFor="room-price">
                                {t("partner.room.pricePerNight")}
                            </label>
                            <div className={form.priceField}>
                                <input
                                    id="room-price"
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    value={values.price || ""}
                                    onChange={(e) => set({ price: Number(e.target.value) })}
                                />
                                <span>{t("partner.room.usdPerNight")}</span>
                            </div>
                        </div>
                    </section>
                </fieldset>

                <div className={form.side}>
                    <section className={styles.card}>
                        <h2 className={styles.cardTitle}>{t("partner.hotel.cover")}</h2>
                        {room ? (
                            canEdit ? (
                                <ThumbnailUploader ownerType="ROOM" ownerId={room.id} />
                            ) : (
                                <p className={styles.muted}>{room.thumbnail ? t("partner.room.hasCover") : t("partner.room.noCover")}</p>
                            )
                        ) : (
                            <p className={styles.muted}>{t("partner.room.uploadAfterCreate")}</p>
                        )}
                    </section>

                    <section className={styles.card}>
                        <div className={styles.cardHead}>
                            <h2 className={styles.cardTitle}>Panorama 360°</h2>
                            {room && canEdit && (
                                <Link href={`/admin/tour/${hotelId}`} target="_blank" rel="noopener" className={styles.link}>
                                    {t("partner.room.editTour")}
                                </Link>
                            )}
                        </div>
                        {room && canEdit ? (
                            <MediaGallery ownerType="ROOM" ownerId={room.id} kind="PANORAMA" />
                        ) : (
                            <p className={styles.muted}>{room ? t("partner.room.panoramaNoPermission") : t("partner.room.panoramaAfterCreate")}</p>
                        )}
                    </section>

                    <section className={styles.card}>
                        <div className={styles.cardHead}>
                            <h2 className={styles.cardTitle}>{t("partner.room.fromType")}</h2>
                            {selectedType && (
                                <Link href={`/partner/room-types/${selectedType.id}`} className={styles.link}>
                                    {t("partner.room.editType")}
                                </Link>
                            )}
                        </div>
                        {selectedType ? (
                            <dl className={form.summary}>
                                <dt>{t("partner.room.capacity")}</dt>
                                <dd>{t("room.maxGuests", { count: selectedType.capacity })}</dd>
                                <dt>{t("partner.room.policies")}</dt>
                                <dd>{roomTypePolicyKeys(selectedType).map((k) => t(k)).join(" · ")}</dd>
                                <dt>{t("partner.col.amenities")}</dt>
                                <dd>{selectedType.amenities.map((a) => a.name).join(", ") || "—"}</dd>
                                <dt>{t("partner.room.views")}</dt>
                                <dd>{selectedType.views.map((v) => v.name).join(", ") || "—"}</dd>
                            </dl>
                        ) : (
                            <p className={styles.muted}>{t("partner.room.pickTypeHint")}</p>
                        )}
                    </section>

                    {room && discounts.length > 0 && (
                        <section className={styles.card}>
                            <h2 className={styles.cardTitle}>{t("partner.room.activeDiscounts")}</h2>
                            {discounts.map((d) => (
                                <div key={d.id} className={styles.lineRow}>
                                    <DiscountTag discount={d} />
                                    <span className={form.hint}>
                                        {formatDateVn(d.startDate, language)} – {formatDateVn(d.endDate, language)}
                                    </span>
                                </div>
                            ))}
                            <Link href="/partner/discounts" className={styles.link}>
                                {t("partner.room.manageDiscounts")}
                            </Link>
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
                            {dirty ? t("partner.form.unsaved") : room ? t("partner.form.allSaved") : ""}
                        </span>
                    )}
                    <div className={form.saveActions}>
                        {room && dirty && (
                            <button type="button" className={controls.buttonGhost} onClick={() => setValues(initial)}>
                                {t("partner.form.discard")}
                            </button>
                        )}
                        <button type="submit" className={controls.button} disabled={saving || (room !== null && !dirty)}>
                            {saving ? t("common.saving") : room ? t("partner.form.saveChanges") : t("partner.room.create")}
                        </button>
                    </div>
                </div>
            )}
        </form>
    );
}
