"use client";

import { Fragment, useState } from "react";
import styles from "@/components/admin/adminPage.module.css";
import MediaGallery from "@/components/media/MediaGallery";
import type { ManagerRoom, ManagerRoomType } from "@/lib/admin/types";
import { formatVnd } from "@/lib/format";
import { roomTypePolicyLabels } from "@/lib/hotels/roomType";

interface HotelRoomsOverviewProps {
    roomTypes: ManagerRoomType[];
    rooms: ManagerRoom[];
}

// Loại phòng + phòng của 1 hotel, CHỈ XEM. Thêm/sửa/xoá chỉ có ở /api/manager/** — backend lấy
// hotel từ tài khoản đăng nhập, admin hệ thống (hotel 0) bị 403 -> chủ khách sạn tự quản lý ở
// cổng /partner. Admin vẫn tải được panorama của từng phòng (media dùng quyền HOTEL_UPDATE_ALL).
export default function HotelRoomsOverview({ roomTypes, rooms }: HotelRoomsOverviewProps) {
    const [panoramaRoomId, setPanoramaRoomId] = useState<number | null>(null);

    return (
        <>
            <div className={styles.card}>
                <h2 className={styles.cardTitle}>Loại phòng ({roomTypes.length})</h2>
                <p style={{ fontSize: 12.5, color: "var(--color-text-muted)", marginTop: 0 }}>
                    Chủ khách sạn thêm/sửa loại phòng và phòng ở cổng đối tác.
                </p>
                {roomTypes.length === 0 ? (
                    <p className={styles.emptyState}>Chưa có loại phòng nào</p>
                ) : (
                    <div className={styles.tableWrap}>
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>Loại phòng</th>
                                    <th>Giá / đêm</th>
                                    <th>Sức chứa</th>
                                    <th>Chính sách</th>
                                    <th>Tiện nghi</th>
                                    <th>Số phòng</th>
                                </tr>
                            </thead>
                            <tbody>
                                {roomTypes.map((t) => (
                                    <tr key={t.id}>
                                        <td>
                                            #{t.id} — {t.name}
                                        </td>
                                        <td>{formatVnd(t.price)}</td>
                                        <td>Tối đa {t.capacity} khách</td>
                                        <td>{roomTypePolicyLabels(t).join(" · ")}</td>
                                        <td>{t.amenities.map((a) => a.name).join(", ") || "—"}</td>
                                        <td>{t.totalRooms}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <div className={styles.card}>
                <h2 className={styles.cardTitle}>Phòng ({rooms.length})</h2>
                {rooms.length === 0 ? (
                    <p className={styles.emptyState}>Chưa có phòng nào</p>
                ) : (
                    <div className={styles.tableWrap}>
                        <table className={styles.table}>
                            <thead>
                                <tr>
                                    <th>Số phòng</th>
                                    <th>Tầng</th>
                                    <th>Loại phòng</th>
                                    <th>Hướng nhìn</th>
                                    <th>Trạng thái</th>
                                    <th aria-label="Panorama" />
                                </tr>
                            </thead>
                            <tbody>
                                {rooms.map((r) => (
                                    <Fragment key={r.id}>
                                        <tr>
                                            <td>
                                                #{r.id} — {r.roomNumber}
                                            </td>
                                            <td>{r.floor ?? "—"}</td>
                                            <td>{r.roomType?.name ?? "—"}</td>
                                            <td>{r.views.map((v) => v.name).join(", ") || "—"}</td>
                                            <td>{r.status === "MAINTENANCE" ? "Bảo trì" : "Hoạt động"}</td>
                                            <td>
                                                <button
                                                    type="button"
                                                    className={styles.linkButton}
                                                    onClick={() => setPanoramaRoomId((id) => (id === r.id ? null : r.id))}
                                                >
                                                    {panoramaRoomId === r.id ? "Đóng" : "Panorama"}
                                                </button>
                                            </td>
                                        </tr>
                                        {panoramaRoomId === r.id && (
                                            <tr>
                                                <td colSpan={6}>
                                                    <MediaGallery ownerType="ROOM" ownerId={r.id} kind="PANORAMA" />
                                                </td>
                                            </tr>
                                        )}
                                    </Fragment>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </>
    );
}
