"use client";

import type { FormEvent } from "react";
import controls from "@/styles/controls.module.css";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import styles from "@/components/admin/adminPage.module.css";
import type { DiscountInput, DiscountUnit, Hotel, Room } from "@/lib/admin/types";
import { nightReduction } from "@/lib/booking/discount";
import { formatPrice } from "@/lib/format";
import { NAME_MAX } from "./discountRules";
import page from "./discounts.module.css";

interface DiscountFormProps {
    form: DiscountInput;
    onChange: (form: DiscountInput) => void;
    // true = áp mọi phòng của khách sạn (roomIds gửi lên là []).
    scopeAll: boolean;
    onScopeAllChange: (scopeAll: boolean) => void;
    editingId: number | null;
    // Admin hệ thống mới được chọn khách sạn; owner/staff luôn là hotel của mình.
    canPickHotel: boolean;
    hotels: Hotel[];
    onHotelChange: (hotelId: number | null) => void;
    // undefined = đang tải phòng của khách sạn đã chọn.
    rooms: Room[] | undefined;
    error: string;
    saving: boolean;
    onSubmit: (e: FormEvent) => void;
    onCancel: () => void;
}

// Form tạo / sửa khuyến mãi, kèm ví dụ giá sau giảm cho 1 phòng mẫu.
export default function DiscountForm({
    form,
    onChange,
    scopeAll,
    onScopeAllChange,
    editingId,
    canPickHotel,
    hotels,
    onHotelChange,
    rooms,
    error,
    saving,
    onSubmit,
    onCancel,
}: DiscountFormProps) {
    const { t } = useLanguage();
    const set = (patch: Partial<DiscountInput>) => onChange({ ...form, ...patch });

    const toggleRoom = (roomId: number) =>
        set({
            roomIds: form.roomIds.includes(roomId) ? form.roomIds.filter((id) => id !== roomId) : [...form.roomIds, roomId],
        });

    // Discount đang nhập dưới dạng RoomDiscount để dùng lại nightReduction.
    const previewDiscount = { ...form, id: 0 };
    const reductionFor = (price: number) => (form.discountValue > 0 ? nightReduction(price, previewDiscount) : 0);
    // Ví dụ giá sau giảm: phòng đầu tiên được chọn, không thì phòng đầu tiên của hotel.
    const previewRoom = rooms?.find((r) => (scopeAll ? true : form.roomIds.includes(r.id))) ?? null;

    return (
        <form className={styles.card} onSubmit={onSubmit} style={{ marginBottom: 16 }}>
            <h2 className={styles.cardTitle}>{editingId ? t("discounts.form.editTitle", { id: editingId }) : t("discounts.form.createTitle")}</h2>
            <div className={styles.formGrid}>
                {canPickHotel && (
                    <div className={`${controls.field} ${styles.formGridFull}`}>
                        <label className={controls.label}>{t("discounts.col.hotel")}</label>
                        <select
                            className={controls.select}
                            value={form.hotelId ?? ""}
                            disabled={editingId !== null}
                            onChange={(e) => onHotelChange(e.target.value ? Number(e.target.value) : null)}
                        >
                            <option value="">{t("discounts.form.pickHotel")}</option>
                            {hotels.map((h) => (
                                <option key={h.id} value={h.id}>
                                    {h.name}
                                </option>
                            ))}
                        </select>
                        {editingId !== null && <p className={page.hint}>{t("discounts.form.hotelLocked")}</p>}
                    </div>
                )}

                <div className={`${controls.field} ${styles.formGridFull}`}>
                    <label className={controls.label}>{t("discounts.form.nameLabel")}</label>
                    <input
                        className={controls.input}
                        maxLength={NAME_MAX}
                        placeholder={t("discounts.form.namePlaceholder")}
                        value={form.name}
                        onChange={(e) => set({ name: e.target.value })}
                    />
                </div>

                <div className={controls.field}>
                    <label className={controls.label}>{t("discounts.form.valueLabel")}</label>
                    <input
                        className={controls.input}
                        type="number"
                        min={0}
                        step={form.discountUnit === "PERCENT" ? "any" : 1}
                        value={form.discountValue || ""}
                        onChange={(e) => set({ discountValue: Number(e.target.value) })}
                    />
                </div>
                <div className={controls.field}>
                    <label className={controls.label}>{t("discounts.form.unitLabel")}</label>
                    <select
                        className={controls.select}
                        value={form.discountUnit}
                        onChange={(e) => set({ discountUnit: e.target.value as DiscountUnit })}
                    >
                        <option value="PERCENT">{t("discounts.form.unitPercent")}</option>
                        <option value="FIXED_AMOUNT">{t("discounts.form.unitAmount")}</option>
                    </select>
                </div>

                <div className={controls.field}>
                    <label className={controls.label}>{t("discounts.form.fromNight")}</label>
                    <input
                        className={controls.input}
                        type="date"
                        value={form.startDate}
                        onChange={(e) => set({ startDate: e.target.value })}
                    />
                </div>
                <div className={controls.field}>
                    <label className={controls.label}>{t("discounts.form.toNight")}</label>
                    <input
                        className={controls.input}
                        type="date"
                        min={form.startDate || undefined}
                        value={form.endDate}
                        onChange={(e) => set({ endDate: e.target.value })}
                    />
                    <p className={page.hint}>{t("discounts.form.toNightHint")}</p>
                </div>

                <div className={`${controls.field} ${styles.formGridFull}`}>
                    <label className={controls.label}>{t("discounts.col.rooms")}</label>
                    <div className={page.scopeOptions}>
                        <label className={styles.checkRow}>
                            <input type="radio" checked={scopeAll} onChange={() => onScopeAllChange(true)} />
                            {t("discounts.form.scopeAll")}
                        </label>
                        <label className={styles.checkRow}>
                            <input type="radio" checked={!scopeAll} onChange={() => onScopeAllChange(false)} />
                            {t("discounts.form.scopePick")}
                        </label>
                    </div>
                    {!scopeAll &&
                        (!form.hotelId ? (
                            <p className={styles.pickerEmpty}>{t("discounts.form.pickHotelFirst")}</p>
                        ) : !rooms ? (
                            <p className={styles.pickerEmpty}>{t("discounts.form.loadingRooms")}</p>
                        ) : rooms.length === 0 ? (
                            <p className={styles.pickerEmpty}>{t("discounts.form.noRooms")}</p>
                        ) : (
                            <div className={styles.pickerGrid}>
                                {rooms.map((r) => {
                                    const checked = form.roomIds.includes(r.id);
                                    const reduction = reductionFor(r.price);
                                    return (
                                        <label key={r.id} className={checked ? styles.pickerChipActive : styles.pickerChip}>
                                            <input type="checkbox" checked={checked} onChange={() => toggleRoom(r.id)} />
                                            {r.name}
                                            <span className={page.roomChipPrice}>
                                                {reduction > 0 && <s>{formatPrice(r.price)}</s>}
                                                {formatPrice(r.price - reduction)}
                                            </span>
                                        </label>
                                    );
                                })}
                            </div>
                        ))}
                </div>

                <label className={`${styles.checkRow} ${styles.formGridFull}`}>
                    <input type="checkbox" checked={form.active} onChange={(e) => set({ active: e.target.checked })} />
                    {t("discounts.form.active")}
                </label>
            </div>

            {previewRoom && form.discountValue > 0 && (
                <div className={page.preview}>
                    {t("discounts.form.previewPrefix")} <strong>{previewRoom.name}</strong> {formatPrice(previewRoom.price)} →{" "}
                    <strong>{formatPrice(previewRoom.price - reductionFor(previewRoom.price))}</strong>{" "}
                    {t("discounts.form.previewSuffix")}
                    {form.discountUnit === "FIXED_AMOUNT" &&
                        form.discountValue >= previewRoom.price &&
                        ` ${t("discounts.form.previewFree")}`}
                    .
                </div>
            )}

            {error && <p className={controls.error}>{error}</p>}
            <div className={styles.formActions}>
                <button type="submit" className={controls.button} disabled={saving}>
                    {saving ? t("common.saving") : editingId ? t("common.update") : t("common.create")}
                </button>
                <button type="button" className={controls.buttonGhost} onClick={onCancel}>
                    {t("common.cancel")}
                </button>
            </div>
        </form>
    );
}
