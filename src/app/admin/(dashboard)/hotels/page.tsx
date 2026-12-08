"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import controls from "@/styles/controls.module.css";
import styles from "@/components/admin/adminPage.module.css";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import ProvinceWardSelect from "@/components/admin/ProvinceWardSelect";
import { AdminApiError } from "@/lib/admin/apiClient";
import { deleteHotel, listHotels } from "@/lib/admin/resources";
import type { Hotel } from "@/lib/admin/types";
import { useLanguage } from "@/components/i18n/LanguageProvider";

export default function HotelsPage() {
    // Ẩn/hiện từng nút theo đúng permission (GET /auth/me), không theo cả
    // module: hasModule("HOTEL") cho qua cả người chỉ có HOTEL_READ, nút
    // "Thêm khách sạn"/"Xoá" sẽ hiện ra rồi bấm vào mới bị backend chặn 403.
    const { hasPermission } = useAdminAccess();
    const { t } = useLanguage();
    const canCreateHotel = hasPermission("HOTEL_CREATE");
    const canDeleteHotel = hasPermission("HOTEL_DELETE_OWN") || hasPermission("HOTEL_DELETE_ALL");
    const [hotels, setHotels] = useState<Hotel[]>([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [query, setQuery] = useState("");
    // Lọc theo tỉnh/phường-xã tái dùng ProvinceWardSelect (đã có sẵn ở form
    // tạo/sửa khách sạn) — chọn xong áp dụng ngay, không cần bấm "Tìm".
    const [provinceId, setProvinceId] = useState<string | null>(null);
    const [wardId, setWardId] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const load = () => {
        setLoading(true);
        listHotels({ page, size: 10, query, provinceId, wardId })
            .then((res) => {
                setHotels(res.result);
                setTotalPages(res.meta.totalPages || 1);
            })
            .catch((e) => setError(e instanceof AdminApiError ? e.message : "common.loadListFailed"))
            .finally(() => setLoading(false));
    };

    useEffect(load, [page, provinceId, wardId]); // eslint-disable-line react-hooks/set-state-in-effect, react-hooks/exhaustive-deps -- tải dữ liệu từ API (external system); query chỉ áp khi bấm Tìm (handleSearchSubmit), không tải lại mỗi lần gõ

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setPage(1);
        load();
    };

    const handleDelete = async (id: number) => {
        if (!confirm(t("admin.hotels.confirmDelete"))) return;
        try {
            await deleteHotel(id);
            load();
        } catch (e) {
            setError(e instanceof AdminApiError ? e.message : t("common.deleteFailed"));
        }
    };

    return (
        <div>
            <div className={styles.pageHeader}>
                <div>
                    <h1 className={styles.pageTitle}>{t("admin.hotels.title")}</h1>
                    <p className={styles.pageSubtitle}>{t("admin.hotels.subtitle")}</p>
                </div>
                {canCreateHotel && (
                    <Link href="/admin/hotels/new" className={controls.button}>
                        {t("admin.hotels.add")}
                    </Link>
                )}
            </div>

            <form className={styles.toolbar} onSubmit={handleSearchSubmit}>
                <div className={styles.toolbarLocation}>
                    <ProvinceWardSelect
                        wardId={wardId}
                        onChange={setWardId}
                        onProvinceChange={setProvinceId}
                    />
                </div>

                <input
                    className={`${controls.input} ${styles.searchInput}`}
                    placeholder={t("admin.hotels.searchPlaceholder")}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                />
                <button type="submit" className={controls.buttonGhost}>
                    {t("common.search")}
                </button>
            </form>

            {error && <p className={controls.error}>{t(error)}</p>}

            <div className={styles.panel}>
                <div className={styles.tableWrap}>
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>{t("common.name")}</th>
                                <th>{t("partner.hotel.address")}</th>
                                <th>{t("admin.hotels.colWard")}</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>
                            {hotels.map((h) => (
                                <tr key={h.id}>
                                    <td>{h.id}</td>
                                    <td>{h.name}</td>
                                    <td>{h.address}</td>
                                    <td>
                                        {h.ward?.name} ({h.ward?.province?.name}) — ward #{h.ward?.id}
                                    </td>
                                    <td>
                                        <div className={styles.rowActions}>
                                            <Link href={`/admin/hotels/${h.id}`} className={styles.linkButton}>
                                                {t("common.edit")}
                                            </Link>
                                            {canDeleteHotel && (
                                                <button type="button" className={styles.linkButtonDanger} onClick={() => handleDelete(h.id)}>
                                                    {t("common.delete")}
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {!loading && hotels.length === 0 && <p className={styles.emptyState}>{t("admin.hotels.empty")}</p>}
                    {loading && <p className={styles.emptyState}>{t("common.loading")}</p>}
                </div>
                <div className={styles.pagination}>
                    <button type="button" className={controls.buttonGhost} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                        {t("common.prev")}
                    </button>
                    <span>
                        {t("common.pageOf", { page, total: totalPages })}
                    </span>
                    <button
                        type="button"
                        className={controls.buttonGhost}
                        disabled={page >= totalPages}
                        onClick={() => setPage((p) => p + 1)}
                    >
                        {t("common.next")}
                    </button>
                </div>
            </div>
        </div>
    );
}
