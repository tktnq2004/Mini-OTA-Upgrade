"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import controls from "@/styles/controls.module.css";
import styles from "@/components/admin/adminPage.module.css";
import ProvinceWardSelect from "@/components/admin/ProvinceWardSelect";
import MediaGallery from "@/components/media/MediaGallery";
import ThumbnailUploader from "@/components/media/ThumbnailUploader";
import { AdminApiError } from "@/lib/admin/apiClient";
import {
    deleteHotel,
    getHotel,
    listHotelRoomTypes,
    updateHotel,
} from "@/lib/admin/resources";
import type { Hotel, HotelInput, ManagerRoomType } from "@/lib/admin/types";
import HotelRoomsOverview from "./_components/HotelRoomsOverview";

export default function HotelDetailPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const hotelId = Number(id);
    const router = useRouter();

    const [hotel, setHotel] = useState<Hotel | null>(null);
    const [roomTypes, setRoomTypes] = useState<ManagerRoomType[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [form, setForm] = useState<HotelInput | null>(null);
    const [formError, setFormError] = useState("");
    const [saving, setSaving] = useState(false);


    const toForm = (h: Hotel): HotelInput => ({
        name: h.name,
        address: h.address,
        image: h.image,
        latitude: h.latitude,
        longitude: h.longitude,
        wardId: h.ward?.id ?? "",
    });

    // Tải lần đầu: cả trang hiện "Đang tải...".
    const load = () => {
        setLoading(true);
        setLoadError("");
        Promise.all([getHotel(hotelId), listHotelRoomTypes(hotelId)])
            .then(([h, rt]) => {
                setHotel(h);
                setRoomTypes(rt);
                setForm(toForm(h));
            })
            .catch((e) => setLoadError(e instanceof AdminApiError ? e.message : "Không tải được khách sạn"))
            .finally(() => setLoading(false));
    };

    // Cập nhật ngầm sau khi thêm/sửa/xoá phòng, loại phòng: không bật loading (cả trang sẽ bị
    // dựng lại, mất vị trí cuộn) và không đụng form khách sạn (có thể đang sửa dở).
    const refresh = async () => {
        try {
            const [h, rt] = await Promise.all([getHotel(hotelId), listHotelRoomTypes(hotelId)]);
            setHotel(h);
            setRoomTypes(rt);
            setLoadError("");
            return h;
        } catch (e) {
            setLoadError(e instanceof AdminApiError ? e.message : "Không tải lại được khách sạn");
            return null;
        }
    };

    useEffect(load, [hotelId]); // eslint-disable-line react-hooks/set-state-in-effect -- tải dữ liệu ban đầu từ API, một external system

    const handleSaveHotel = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form) return;
        if (!form.name || !form.address || !form.image || !form.latitude || !form.longitude || !form.wardId) {
            setFormError("Vui lòng nhập đủ thông tin, kể cả ward ID");
            return;
        }
        setFormError("");
        setSaving(true);
        try {
            await updateHotel(hotelId, form);
            // Backend tự nối phường/tỉnh vào address -> lấy lại giá trị đã lưu.
            const saved = await refresh();
            if (saved) setForm(toForm(saved));
        } catch (e) {
            setFormError(e instanceof AdminApiError ? e.message : "Cập nhật thất bại");
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteHotel = async () => {
        if (!confirm("Xoá khách sạn này? Toàn bộ phòng, ảnh và tour 360° của khách sạn cũng sẽ bị xoá vĩnh viễn.")) return;
        try {
            await deleteHotel(hotelId);
            router.push("/admin/hotels");
        } catch (e) {
            setLoadError(e instanceof AdminApiError ? e.message : "Xoá thất bại");
        }
    };

    if (loading) return <p className={styles.emptyState}>Đang tải...</p>;
    if (!hotel || !form) return <p className={controls.error}>{loadError || "Không tìm thấy khách sạn"}</p>;

    return (
        <div>
            <Link href="/admin/hotels" className={styles.backLink}>
                ← Quay lại danh sách khách sạn
            </Link>
            <div className={styles.pageHeader}>
                <div>
                    <h1 className={styles.pageTitle}>{hotel.name}</h1>
                    <p className={styles.pageSubtitle}>
                        Khách sạn #{hotel.id} — {hotel.ward?.name}, {hotel.ward?.province?.name} (ward #{hotel.ward?.id})
                    </p>
                </div>
                <button type="button" className={styles.linkButtonDanger} onClick={handleDeleteHotel}>
                    Xoá khách sạn
                </button>
            </div>

            {loadError && <p className={controls.error}>{loadError}</p>}

            <div className={styles.stack}>
                <form className={styles.card} onSubmit={handleSaveHotel}>
                    <h2 className={styles.cardTitle}>Thông tin khách sạn</h2>
                    <div className={styles.formGrid}>
                        <div className={`${controls.field} ${styles.formGridFull}`}>
                            <label className={controls.label}>Tên khách sạn</label>
                            <input className={controls.input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                        </div>
                        <div className={`${controls.field} ${styles.formGridFull}`}>
                            <label className={controls.label}>Địa chỉ</label>
                            <input className={controls.input} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                        </div>
                        <div className={`${controls.field} ${styles.formGridFull}`}>
                            <label className={controls.label}>URL ảnh</label>
                            <input className={controls.input} value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label}>Latitude</label>
                            <input className={controls.input} value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} />
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label}>Longitude</label>
                            <input className={controls.input} value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} />
                        </div>
                        <ProvinceWardSelect wardId={form.wardId} onChange={(wardId) => setForm({ ...form, wardId })} />
                    </div>
                    {formError && <p className={controls.error}>{formError}</p>}
                    <div className={styles.formActions}>
                        <button type="submit" className={controls.button} disabled={saving}>
                            {saving ? "Đang lưu..." : "Lưu thay đổi"}
                        </button>
                    </div>
                </form>

                <div className={styles.card}>
                    <h2 className={styles.cardTitle}>Ảnh khách sạn</h2>
                    <ThumbnailUploader ownerType="HOTEL" ownerId={hotelId} />
                </div>

                <div className={styles.card}>
                    <h2 className={styles.cardTitle}>Panorama 360° của khách sạn</h2>
                   
                    <MediaGallery ownerType="HOTEL" ownerId={hotelId} kind="PANORAMA" />
                </div>

                <div className={styles.card}>
                    <h2 className={styles.cardTitle}>Quản lý panorama</h2>
                    
                    <Link
                        href={`/admin/tour/${hotelId}`}
                        target="_blank"
                        rel="noopener"
                        className={controls.button}
                        style={{ textDecoration: "none", display: "inline-flex" }}
                    >
                        Quản lý panorama ↗
                    </Link>
                </div>

                <HotelRoomsOverview roomTypes={roomTypes} rooms={hotel.rooms ?? []} />
            </div>
        </div>
    );
}
