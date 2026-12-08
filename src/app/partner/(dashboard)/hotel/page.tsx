"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import controls from "@/styles/controls.module.css";
import ProvinceWardSelect from "@/components/admin/ProvinceWardSelect";
import MediaGallery from "@/components/media/MediaGallery";
import ThumbnailUploader from "@/components/media/ThumbnailUploader";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { AdminApiError } from "@/lib/admin/apiClient";
import { updateHotel } from "@/lib/admin/resources";
import type { Hotel, HotelInput } from "@/lib/admin/types";
import { usePartnerHotel } from "../../_components/PartnerHotelProvider";
import styles from "../../partner.module.css";

const toInput = (h: Hotel): HotelInput => ({
    name: h.name,
    address: h.address,
    image: h.image,
    latitude: h.latitude,
    longitude: h.longitude,
    wardId: h.ward?.id ?? "",
});

// Owner chỉ sửa hotel của mình — không có tạo/xoá hotel (việc của admin hệ thống).
export default function PartnerHotelPage() {
    const { t } = useLanguage();
    const { hotel, error } = usePartnerHotel();

    if (error) return <p className={controls.error}>{t(error)}</p>;
    if (!hotel) return <p className={styles.empty}>{t("common.loading")}</p>;
    // key: tải lại hotel (sau khi lưu) thì form khởi tạo lại từ dữ liệu mới.
    return <HotelEditor key={hotel.updatedAt ?? hotel.id} hotel={hotel} />;
}

function HotelEditor({ hotel }: { hotel: Hotel }) {
    const { hasPermission } = useAdminAccess();
    const { t } = useLanguage();
    const { reload } = usePartnerHotel();
    const canEdit = hasPermission("HOTEL_UPDATE_OWN");
    const [form, setForm] = useState<HotelInput>(() => toInput(hotel));
    const [error, setError] = useState("");
    const [saved, setSaved] = useState(false);
    const [saving, setSaving] = useState(false);
    const set = (patch: Partial<HotelInput>) => {
        setSaved(false);
        setForm((f) => ({ ...f, ...patch }));
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!form.name.trim() || !form.address.trim()) return setError(t("partner.hotel.errorNameAddress"));
        if (!form.wardId) return setError(t("partner.hotel.errorWard"));
        if (!form.latitude || !form.longitude) return setError(t("partner.hotel.errorLocation"));
        setError("");
        setSaving(true);
        try {
            // Ảnh đại diện lấy theo ảnh đã tải lên (ô "Ảnh đại diện" bên dưới).
            await updateHotel(hotel.id, { ...form, image: hotel.image });
            await reload();
            setSaved(true);
        } catch (err) {
            setError(err instanceof AdminApiError ? err.message : t("partner.hotel.saveFailed"));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div>
            <header className={styles.header}>
                <div>
                    <h1 className={styles.title}>{t("partner.hotel.title")}</h1>
                    <p className={styles.subtitle}>{t("partner.hotel.subtitle")}</p>
                </div>
                <Link href={`/hotel/${hotel.id}`} target="_blank" rel="noopener" className={controls.buttonGhost}>
                    {t("partner.hotel.viewPublic")}
                </Link>
            </header>

            <div className={styles.stack}>
                <form className={styles.card} onSubmit={handleSubmit}>
                    <h2 className={styles.cardTitle}>{t("partner.hotel.basicInfo")}</h2>
                    <fieldset className={`${styles.fieldset} ${styles.formGrid}`} disabled={!canEdit}>
                        <div className={`${controls.field} ${styles.formFull}`}>
                            <label className={controls.label} htmlFor="hotel-name">
                                {t("partner.hotel.name")}
                            </label>
                            <input
                                id="hotel-name"
                                className={controls.input}
                                value={form.name}
                                onChange={(e) => set({ name: e.target.value })}
                            />
                        </div>
                        <div className={`${controls.field} ${styles.formFull}`}>
                            <label className={controls.label} htmlFor="hotel-address">
                                {t("partner.hotel.address")}
                            </label>
                            <input
                                id="hotel-address"
                                className={controls.input}
                                value={form.address}
                                onChange={(e) => set({ address: e.target.value })}
                            />
                        </div>
                        <ProvinceWardSelect wardId={form.wardId} onChange={(wardId) => set({ wardId })} />
                        <div className={controls.field}>
                            <label className={controls.label} htmlFor="hotel-lat">
                                {t("partner.hotel.latitude")}
                            </label>
                            <input
                                id="hotel-lat"
                                className={controls.input}
                                value={form.latitude}
                                onChange={(e) => set({ latitude: e.target.value })}
                            />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label} htmlFor="hotel-lng">
                                {t("partner.hotel.longitude")}
                            </label>
                            <input
                                id="hotel-lng"
                                className={controls.input}
                                value={form.longitude}
                                onChange={(e) => set({ longitude: e.target.value })}
                            />
                        </div>
                    </fieldset>
                    {error && <p className={controls.error}>{error}</p>}
                    {canEdit && (
                        <div className={styles.actionsEnd}>
                            {saved && <span className={styles.muted}>{t("common.saved")}</span>}
                            <button type="submit" className={controls.button} disabled={saving}>
                                {saving ? t("common.saving") : t("partner.hotel.save")}
                            </button>
                        </div>
                    )}
                </form>

                {canEdit && (
                    <div className={styles.split}>
                        <section className={`${styles.card} ${styles.splitMain}`}>
                            <h2 className={styles.cardTitle}>{t("partner.hotel.cover")}</h2>
                            <p className={styles.muted}>{t("partner.hotel.coverHint")}</p>
                            <ThumbnailUploader ownerType="HOTEL" ownerId={hotel.id} />
                        </section>

                        <section className={`${styles.card} ${styles.splitMain}`}>
                            <div className={styles.cardHead}>
                                <h2 className={styles.cardTitle}>{t("partner.hotel.tour")}</h2>
                                <Link
                                    href={`/admin/tour/${hotel.id}`}
                                    target="_blank"
                                    rel="noopener"
                                    className={styles.link}
                                >
                                    {t("partner.hotel.openTourEditor")}
                                </Link>
                            </div>
                            <p className={styles.muted}>{t("partner.hotel.tourHint")}</p>
                            <MediaGallery ownerType="HOTEL" ownerId={hotel.id} kind="PANORAMA" />
                        </section>
                    </div>
                )}
            </div>
        </div>
    );
}
