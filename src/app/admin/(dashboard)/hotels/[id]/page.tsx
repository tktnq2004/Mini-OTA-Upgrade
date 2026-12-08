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
    createRoom,
    deleteHotel,
    getHotel,
    listAmenities,
    listRoomTypes,
    listViews,
    updateHotel,
} from "@/lib/admin/resources";
import type { Amenity, Hotel, HotelInput, RoomInput, RoomType, View } from "@/lib/admin/types";
import RoomCard from "./_components/RoomCard";
import RoomTypesSection from "./_components/RoomTypesSection";
import { useLanguage } from "@/components/i18n/LanguageProvider";

const EMPTY_ROOM: Omit<RoomInput, "hotelId"> = {
    name: "",
    price: 0,
    thumbnail: "",
    description: "",
    roomTypeId: 0,
};

export default function HotelDetailPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const hotelId = Number(id);
    const router = useRouter();
    const { t } = useLanguage();

    const [hotel, setHotel] = useState<Hotel | null>(null);
    const [roomTypes, setRoomTypes] = useState<RoomType[]>([]);
    const [amenities, setAmenities] = useState<Amenity[]>([]);
    const [views, setViews] = useState<View[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [form, setForm] = useState<HotelInput | null>(null);
    const [formError, setFormError] = useState("");
    const [saving, setSaving] = useState(false);

    const [showAddRoom, setShowAddRoom] = useState(false);
    const [roomForm, setRoomForm] = useState(EMPTY_ROOM);
    const [roomError, setRoomError] = useState("");
    const [roomSaving, setRoomSaving] = useState(false);

    const load = () => {
        setLoading(true);
        setLoadError("");
        Promise.all([getHotel(hotelId), listAmenities(), listViews(), listRoomTypes(hotelId)])
            .then(([h, a, v, rt]) => {
                setHotel(h);
                setRoomTypes(rt);
                setAmenities(a);
                setViews(v);
                setForm({
                    name: h.name,
                    address: h.address,
                    image: h.image,
                    latitude: h.latitude,
                    longitude: h.longitude,
                    wardId: h.ward?.id ?? "",
                });
            })
            .catch((e) => setLoadError(e instanceof AdminApiError ? e.message : "admin.hotel.loadFailed"))
            .finally(() => setLoading(false));
    };

    useEffect(load, [hotelId]); // eslint-disable-line react-hooks/set-state-in-effect -- tải dữ liệu ban đầu từ API, một external system

    const handleSaveHotel = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form) return;
        if (!form.name || !form.address || !form.image || !form.latitude || !form.longitude || !form.wardId) {
            setFormError(t("admin.hotel.errorRequired"));
            return;
        }
        setFormError("");
        setSaving(true);
        try {
            await updateHotel(hotelId, form);
            load();
        } catch (e) {
            setFormError(e instanceof AdminApiError ? e.message : t("common.updateFailed"));
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteHotel = async () => {
        if (!confirm(t("admin.hotels.confirmDelete"))) return;
        try {
            await deleteHotel(hotelId);
            router.push("/admin/hotels");
        } catch (e) {
            setLoadError(e instanceof AdminApiError ? e.message : t("common.deleteFailed"));
        }
    };

    const handleAddRoom = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!roomForm.name || !roomForm.price || !roomForm.thumbnail || !roomForm.description || !roomForm.roomTypeId) {
            setRoomError(t("admin.rooms.errorRequired"));
            return;
        }
        setRoomError("");
        setRoomSaving(true);
        try {
            await createRoom({ ...roomForm, hotelId });
            setRoomForm(EMPTY_ROOM);
            setShowAddRoom(false);
            load();
        } catch (e) {
            setRoomError(e instanceof AdminApiError ? e.message : t("admin.rooms.createFailed"));
        } finally {
            setRoomSaving(false);
        }
    };

    if (loading) return <p className={styles.emptyState}>{t("common.loading")}</p>;
    if (loadError || !hotel || !form) return <p className={controls.error}>{t(loadError || "admin.hotel.notFound")}</p>;

    return (
        <div>
            <Link href="/admin/hotels" className={styles.backLink}>
                {t("admin.hotel.backToList")}
            </Link>
            <div className={styles.pageHeader}>
                <div>
                    <h1 className={styles.pageTitle}>{hotel.name}</h1>
                    <p className={styles.pageSubtitle}>
                        {t("admin.hotel.numbered", { id: hotel.id })} — {hotel.ward?.name}, {hotel.ward?.province?.name} (ward #{hotel.ward?.id})
                    </p>
                </div>
                <button type="button" className={styles.linkButtonDanger} onClick={handleDeleteHotel}>
                    {t("admin.hotel.delete")}
                </button>
            </div>

            <div className={styles.stack}>
                <form className={styles.card} onSubmit={handleSaveHotel}>
                    <h2 className={styles.cardTitle}>{t("admin.hotel.info")}</h2>
                    <div className={styles.formGrid}>
                        <div className={`${controls.field} ${styles.formGridFull}`}>
                            <label className={controls.label}>{t("partner.hotel.name")}</label>
                            <input className={controls.input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                        </div>
                        <div className={`${controls.field} ${styles.formGridFull}`}>
                            <label className={controls.label}>{t("partner.hotel.address")}</label>
                            <input className={controls.input} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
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
                    {formError && <p className={controls.error}>{formError}</p>}
                    <div className={styles.formActions}>
                        <button type="submit" className={controls.button} disabled={saving}>
                            {saving ? t("common.saving") : t("common.saveChanges")}
                        </button>
                    </div>
                </form>

                <div className={styles.card}>
                    <h2 className={styles.cardTitle}>{t("admin.hotel.photo")}</h2>
                    <ThumbnailUploader ownerType="HOTEL" ownerId={hotelId} />
                </div>

                <div className={styles.card}>
                    <h2 className={styles.cardTitle}>{t("admin.hotel.panoramas")}</h2>
                    <MediaGallery ownerType="HOTEL" ownerId={hotelId} kind="PANORAMA" />
                </div>

                <div className={styles.card}>
                    <h2 className={styles.cardTitle}>{t("admin.hotel.managePanoramas")}</h2>
                    <Link
                        href={`/admin/tour/${hotelId}`}
                        target="_blank"
                        rel="noopener"
                        className={controls.button}
                        style={{ textDecoration: "none", display: "inline-flex" }}
                    >
                        {t("admin.hotel.managePanoramas")} ↗
                    </Link>
                </div>

                <RoomTypesSection
                    hotelId={hotelId}
                    roomTypes={roomTypes}
                    rooms={hotel.rooms ?? []}
                    amenities={amenities}
                    views={views}
                    onChanged={load}
                />

                <div>
                    <div className={styles.pageHeader}>
                        <h2 className={styles.cardTitle} style={{ margin: 0 }}>
                            {t("admin.rooms.heading", { count: hotel.rooms?.length ?? 0 })}
                        </h2>
                        <button type="button" className={controls.button} onClick={() => setShowAddRoom((v) => !v)}>
                            {showAddRoom ? t("common.close") : t("partner.room.addTitle")}
                        </button>
                    </div>

                    {showAddRoom && (
                        <form className={styles.card} onSubmit={handleAddRoom} style={{ marginBottom: 14 }}>
                            <h2 className={styles.cardTitle}>{t("admin.rooms.addNew")}</h2>
                            <div className={styles.formGrid}>
                                <div className={controls.field}>
                                    <label className={controls.label}>{t("partner.room.name")}</label>
                                    <input
                                        className={controls.input}
                                        value={roomForm.name}
                                        onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })}
                                    />
                                </div>
                                <div className={controls.field}>
                                    <label className={controls.label}>{t("admin.rooms.price")}</label>
                                    <input
                                        className={controls.input}
                                        type="number"
                                        min={0}
                                        step="0.01"
                                        value={roomForm.price || ""}
                                        onChange={(e) => setRoomForm({ ...roomForm, price: Number(e.target.value) })}
                                    />
                                </div>
                                <div className={controls.field}>
                                    <label className={controls.label}>{t("admin.rooms.type")}</label>
                                    <select
                                        className={controls.select}
                                        value={roomForm.roomTypeId || ""}
                                        onChange={(e) => setRoomForm({ ...roomForm, roomTypeId: Number(e.target.value) })}
                                    >
                                        <option value="">{roomTypes.length ? t("partner.room.pickType") : t("admin.rooms.noTypes")}</option>
                                        {roomTypes.map((rt) => (
                                            <option key={rt.id} value={rt.id}>
                                                {rt.roomTypeName} · {t("room.maxGuests", { count: rt.capacity })}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className={`${controls.field} ${styles.formGridFull}`}>
                                    <label className={controls.label}>{t("admin.rooms.thumbnailUrl")}</label>
                                    <input
                                        className={controls.input}
                                        value={roomForm.thumbnail}
                                        onChange={(e) => setRoomForm({ ...roomForm, thumbnail: e.target.value })}
                                    />
                                </div>
                                <div className={`${controls.field} ${styles.formGridFull}`}>
                                    <label className={controls.label}>{t("partner.room.description")}</label>
                                    <textarea
                                        className={controls.textarea}
                                        value={roomForm.description}
                                        onChange={(e) => setRoomForm({ ...roomForm, description: e.target.value })}
                                    />
                                </div>
                            </div>
                            {roomError && <p className={controls.error}>{roomError}</p>}
                            <div className={styles.formActions}>
                                <button type="submit" className={controls.button} disabled={roomSaving}>
                                    {roomSaving ? t("common.creating") : t("partner.room.create")}
                                </button>
                            </div>
                        </form>
                    )}

                    <div className={styles.stack}>
                        {(hotel.rooms ?? []).map((room) => (
                            <RoomCard key={room.id} room={room} roomTypes={roomTypes} onChanged={load} />
                        ))}
                        {(hotel.rooms?.length ?? 0) === 0 && <p className={styles.emptyState}>{t("partner.rooms.empty")}</p>}
                    </div>
                </div>
            </div>
        </div>
    );
}
