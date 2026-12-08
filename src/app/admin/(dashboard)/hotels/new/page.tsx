"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import controls from "@/styles/controls.module.css";
import styles from "@/components/admin/adminPage.module.css";
import ProvinceWardSelect from "@/components/admin/ProvinceWardSelect";
import { AdminApiError } from "@/lib/admin/apiClient";
import { createHotel } from "@/lib/admin/resources";
import type { HotelInput } from "@/lib/admin/types";
import { useLanguage } from "@/components/i18n/LanguageProvider";

const EMPTY: HotelInput = { name: "", address: "", image: "", latitude: "", longitude: "", wardId: "" };

export default function NewHotelPage() {
    const router = useRouter();
    const { t } = useLanguage();
    const [form, setForm] = useState<HotelInput>(EMPTY);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.name || !form.address || !form.image || !form.latitude || !form.longitude || !form.wardId) {
            setError(t("admin.hotel.errorRequired"));
            return;
        }
        setError("");
        setSaving(true);
        try {
            const hotel = await createHotel(form);
            router.push(`/admin/hotels/${hotel.id}`);
        } catch (e) {
            setError(e instanceof AdminApiError ? e.message : t("admin.hotel.createFailed"));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div>
            <Link href="/admin/hotels" className={styles.backLink}>
                {t("admin.hotel.backToList")}
            </Link>
            <div className={styles.pageHeader}>
                <div>
                    <h1 className={styles.pageTitle}>{t("admin.hotels.add")}</h1>
                    <p className={styles.pageSubtitle}>{t("admin.hotel.newSubtitle")}</p>
                </div>
            </div>

            <form className={styles.card} onSubmit={handleSubmit}>
                <div className={styles.formGrid}>
                    <div className={`${controls.field} ${styles.formGridFull}`}>
                        <label className={controls.label}>{t("partner.hotel.name")}</label>
                        <input className={controls.input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                    </div>
                    <div className={`${controls.field} ${styles.formGridFull}`}>
                        <label className={controls.label}>{t("admin.hotel.addressStreet")}</label>
                        <input className={controls.input} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                        <span style={{ fontSize: 11.5, color: "var(--color-text-faint)" }}>
                            {t("admin.hotel.addressHint")}
                        </span>
                    </div>
                    <div className={`${controls.field} ${styles.formGridFull}`}>
                        <label className={controls.label}>{t("admin.hotel.imageUrl")}</label>
                        <input className={controls.input} value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} />
                    </div>
                    <div className={controls.field}>
                        <label className={controls.label}>{t("partner.hotel.latitude")}</label>
                        <input className={controls.input} value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} />
                    </div>
                    <div className={controls.field}>
                        <label className={controls.label}>{t("partner.hotel.longitude")}</label>
                        <input className={controls.input} value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} />
                    </div>
                    <ProvinceWardSelect wardId={form.wardId} onChange={(wardId) => setForm({ ...form, wardId })} />
                </div>
                {error && <p className={controls.error}>{error}</p>}
                <div className={styles.formActions}>
                    <button type="submit" className={controls.button} disabled={saving}>
                        {saving ? t("common.creating") : t("admin.hotel.create")}
                    </button>
                </div>
            </form>
        </div>
    );
}
