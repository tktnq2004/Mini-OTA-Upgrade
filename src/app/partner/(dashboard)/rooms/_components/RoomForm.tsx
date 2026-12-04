"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import controls from "@/styles/controls.module.css";
import DiscountTag from "@/components/DiscountTag/DiscountTag";
import MediaGallery from "@/components/media/MediaGallery";
import { AdminApiError, conflictLines } from "@/lib/admin/apiClient";
import { listViews } from "@/lib/admin/resources";
import type { Discount, ManagerRoom, ManagerRoomInput, ManagerRoomType, RoomStatus, View } from "@/lib/admin/types";
import { formatDateVn, formatVnd } from "@/lib/format";
import { roomTypePolicyLabels } from "@/lib/hotels/roomType";
import { createMyRoom, deleteMyRoom, updateMyRoom } from "@/lib/partner/resources";
import form from "../../../_components/EditForm.module.css";
import { usePartnerHotel } from "../../../_components/PartnerHotelProvider";
import styles from "../../../partner.module.css";

interface RoomFormProps {
    hotelId: number;
    // null = thêm phòng mới.
    room: ManagerRoom | null;
    // Loại phòng của hotel; null = đang tải.
    roomTypes: ManagerRoomType[] | null;
    // Khuyến mãi đang áp cho phòng này (chỉ hiển thị; sửa ở trang Giảm giá).
    discounts: Discount[];
    canEdit: boolean;
    canDelete: boolean;
}

// Phòng vật lý: số phòng, tầng, loại, hướng nhìn, trạng thái. Giá, ảnh, sức chứa, chính sách,
// tiện nghi thuộc loại phòng (sửa ở /partner/room-types).
interface RoomValues {
    roomNumber: string;
    // "" = không ghi tầng.
    floor: string;
    // 0 = chưa chọn.
    roomTypeId: number;
    viewIds: number[];
    status: RoomStatus;
}

const ROOM_NUMBER_PATTERN = /^[A-Za-z0-9-]+$/;

const toValues = (room: ManagerRoom | null): RoomValues => ({
    roomNumber: room?.roomNumber ?? "",
    floor: room?.floor == null ? "" : String(room.floor),
    roomTypeId: room?.roomType?.id ?? 0,
    viewIds: (room?.views ?? []).map((v) => v.id).sort((a, b) => a - b),
    status: room?.status ?? "AVAILABLE",
});

const sameValues = (a: RoomValues, b: RoomValues) => JSON.stringify(a) === JSON.stringify(b);
const toggle = (ids: number[], id: number) =>
    (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]).sort((a, b) => a - b);

// Trang thêm/sửa 1 phòng (/partner/rooms/new và /partner/rooms/{id}): cột chính là thông tin
// phòng, cột phụ là panorama + tóm tắt loại phòng + khuyến mãi; thanh lưu dính đáy trang.
export default function RoomForm({ hotelId, room, roomTypes, discounts, canEdit, canDelete }: RoomFormProps) {
    const router = useRouter();
    const { reload } = usePartnerHotel();
    const [views, setViews] = useState<View[]>([]);
    const [initial, setInitial] = useState<RoomValues>(() => toValues(room));
    const [values, setValues] = useState<RoomValues>(initial);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const dirty = !sameValues(values, initial);
    const set = (patch: Partial<RoomValues>) => setValues((v) => ({ ...v, ...patch }));
    const selectedType = roomTypes?.find((t) => t.id === values.roomTypeId) ?? null;

    useEffect(() => {
        listViews()
            .then(setViews)
            .catch(() => undefined);
    }, []);

    // Rời trang khi còn thay đổi chưa lưu -> trình duyệt hỏi lại.
    useEffect(() => {
        if (!dirty) return;
        const warn = (e: BeforeUnloadEvent) => e.preventDefault();
        window.addEventListener("beforeunload", warn);
        return () => window.removeEventListener("beforeunload", warn);
    }, [dirty]);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        const roomNumber = values.roomNumber.trim();
        if (!roomNumber) return setError("Nhập số phòng");
        if (roomNumber.length > 20 || !ROOM_NUMBER_PATTERN.test(roomNumber)) {
            return setError("Số phòng tối đa 20 ký tự, chỉ gồm chữ, số và dấu '-'");
        }
        const floor = values.floor.trim() === "" ? null : Number(values.floor);
        if (floor !== null && !(Number.isInteger(floor) && floor >= -5 && floor <= 200)) {
            return setError("Tầng là số nguyên từ -5 đến 200");
        }
        if (!values.roomTypeId) return setError("Chọn loại phòng");
        setError("");
        setSaving(true);
        const input: ManagerRoomInput = {
            roomNumber,
            floor,
            roomTypeId: values.roomTypeId,
            viewIds: values.viewIds,
            status: values.status,
        };
        try {
            if (room) {
                await updateMyRoom(room.id, input);
                await reload();
                setInitial(values);
            } else {
                const created = await createMyRoom(input);
                await reload();
                // Mở ngay trang sửa của phòng mới để tải panorama (cần id phòng).
                setInitial(values);
                router.replace(`/partner/rooms/${created.id}`);
            }
        } catch (err) {
            setError(err instanceof AdminApiError ? err.message : "Lưu phòng thất bại");
        } finally {
            setSaving(false);
        }
    };

    // 409: phòng còn đơn đặt (không xoá được — chuyển sang Bảo trì), hoặc panorama của phòng
    // đang được hotspot ở nơi khác trỏ tới -> hỏi lại rồi mới xoá kèm.
    const handleDelete = async () => {
        if (!room) return;
        if (!confirm(`Xoá phòng "${room.roomNumber}"? Toàn bộ panorama của phòng cũng bị xoá vĩnh viễn.`)) return;
        const done = async () => {
            setInitial(values);
            await reload();
            router.push("/partner/rooms");
        };
        try {
            await deleteMyRoom(room.id);
            await done();
        } catch (err) {
            if (err instanceof AdminApiError && err.status === 409) {
                const proceed = confirm(
                    `Không xoá được phòng "${room.roomNumber}":\n\n` +
                        conflictLines(err)
                            .map((line) => `• ${line}`)
                            .join("\n") +
                        "\n\nNếu chỉ vướng liên kết panorama, có thể xoá kèm các liên kết đó. Thử xoá kèm?"
                );
                if (!proceed) return;
                try {
                    await deleteMyRoom(room.id, true);
                    await done();
                } catch (err2) {
                    setError(err2 instanceof AdminApiError ? err2.message : "Xoá phòng thất bại");
                }
                return;
            }
            setError(err instanceof AdminApiError ? err.message : "Xoá phòng thất bại");
        }
    };

    return (
        <form onSubmit={handleSubmit}>
            <Link href="/partner/rooms" className={form.back}>
                ← Danh sách phòng
            </Link>

            <header className={styles.header}>
                <div>
                    <h1 className={styles.title}>{room ? `Phòng ${room.roomNumber}` : "Thêm phòng"}</h1>
                    <p className={styles.subtitle}>
                        {room
                            ? `Phòng #${room.id}${room.roomType ? ` · ${room.roomType.name}` : ""}`
                            : "Điền thông tin phòng. Tạo xong bạn tải panorama ngay trên trang này."}
                    </p>
                </div>
                {room && canDelete && (
                    <div className={form.headerActions}>
                        <button type="button" className={styles.dangerButton} onClick={handleDelete}>
                            Xoá phòng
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
                                <label className={controls.label} htmlFor="room-number">
                                    Số phòng
                                </label>
                                <input
                                    id="room-number"
                                    className={controls.input}
                                    placeholder="vd. 101"
                                    maxLength={20}
                                    value={values.roomNumber}
                                    onChange={(e) => set({ roomNumber: e.target.value })}
                                />
                            </div>
                            <div className={controls.field}>
                                <label className={controls.label} htmlFor="room-floor">
                                    Tầng
                                </label>
                                <input
                                    id="room-floor"
                                    type="number"
                                    min={-5}
                                    max={200}
                                    className={controls.input}
                                    value={values.floor}
                                    onChange={(e) => set({ floor: e.target.value })}
                                />
                            </div>
                        </div>
                        <div className={controls.field}>
                            <label className={controls.label} htmlFor="room-type">
                                Loại phòng
                            </label>
                            <select
                                id="room-type"
                                className={controls.select}
                                value={values.roomTypeId || ""}
                                onChange={(e) => set({ roomTypeId: Number(e.target.value) })}
                            >
                                <option value="">{roomTypes === null ? "Đang tải..." : "— Chọn loại phòng —"}</option>
                                {(roomTypes ?? []).map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.name} · {formatVnd(t.price)} · tối đa {t.capacity} khách
                                    </option>
                                ))}
                            </select>
                            {roomTypes?.length === 0 ? (
                                <span className={form.hint}>
                                    Khách sạn chưa có loại phòng nào —{" "}
                                    <Link href="/partner/room-types/new" className={styles.link}>
                                        tạo loại phòng
                                    </Link>{" "}
                                    trước.
                                </span>
                            ) : (
                                <span className={form.hint}>Giá, ảnh, sức chứa, chính sách, tiện nghi lấy theo loại phòng.</span>
                            )}
                        </div>
                        <label className={form.switchRow}>
                            <span>
                                <span className={form.switchLabel}>Đang bảo trì</span>
                                <span className={form.hint}>Phòng bảo trì không nhận đặt mới.</span>
                            </span>
                            <input
                                type="checkbox"
                                role="switch"
                                className={form.switch}
                                checked={values.status === "MAINTENANCE"}
                                onChange={(e) => set({ status: e.target.checked ? "MAINTENANCE" : "AVAILABLE" })}
                            />
                        </label>
                    </section>

                    <section className={styles.card}>
                        <div className={styles.cardHead}>
                            <h2 className={styles.cardTitle}>Hướng nhìn</h2>
                            <span className={form.hint}>
                                {values.viewIds.length} / {views.length} đã chọn
                            </span>
                        </div>
                        {views.length === 0 ? (
                            <p className={styles.muted}>Đang tải danh sách...</p>
                        ) : (
                            <div className={form.tiles}>
                                {views.map((v) => {
                                    const checked = values.viewIds.includes(v.id);
                                    return (
                                        <label key={v.id} className={checked ? form.tileOn : form.tile}>
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() => set({ viewIds: toggle(values.viewIds, v.id) })}
                                            />
                                            {v.name}
                                        </label>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                </fieldset>

                <div className={form.side}>
                    <section className={styles.card}>
                        <div className={styles.cardHead}>
                            <h2 className={styles.cardTitle}>Panorama 360°</h2>
                            {room && canEdit && (
                                <Link href={`/admin/tour/${hotelId}`} target="_blank" rel="noopener" className={styles.link}>
                                    Sửa tour ↗
                                </Link>
                            )}
                        </div>
                        {room && canEdit ? (
                            <MediaGallery ownerType="ROOM" ownerId={room.id} kind="PANORAMA" />
                        ) : (
                            <p className={styles.muted}>{room ? "Chỉ người có quyền sửa phòng mới tải panorama." : "Tải panorama sau khi tạo phòng."}</p>
                        )}
                    </section>

                    <section className={styles.card}>
                        <div className={styles.cardHead}>
                            <h2 className={styles.cardTitle}>Theo loại phòng</h2>
                            {selectedType && (
                                <Link href={`/partner/room-types/${selectedType.id}`} className={styles.link}>
                                    Sửa loại →
                                </Link>
                            )}
                        </div>
                        {selectedType ? (
                            <dl className={form.summary}>
                                <dt>Giá</dt>
                                <dd>{formatVnd(selectedType.price)} / đêm</dd>
                                <dt>Sức chứa</dt>
                                <dd>Tối đa {selectedType.capacity} khách</dd>
                                <dt>Chính sách</dt>
                                <dd>{roomTypePolicyLabels(selectedType).join(" · ")}</dd>
                                <dt>Tiện nghi</dt>
                                <dd>{selectedType.amenities.map((a) => a.name).join(", ") || "—"}</dd>
                            </dl>
                        ) : (
                            <p className={styles.muted}>Chọn loại phòng để xem giá, sức chứa, chính sách, tiện nghi.</p>
                        )}
                    </section>

                    {room && discounts.length > 0 && (
                        <section className={styles.card}>
                            <h2 className={styles.cardTitle}>Giảm giá đang áp dụng</h2>
                            {discounts.map((d) => (
                                <div key={d.id} className={styles.lineRow}>
                                    <DiscountTag discount={d} />
                                    <span className={form.hint}>
                                        {formatDateVn(d.startDate)} – {formatDateVn(d.endDate)}
                                    </span>
                                </div>
                            ))}
                            <Link href="/partner/discounts" className={styles.link}>
                                Quản lý giảm giá →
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
                            {dirty ? "● Có thay đổi chưa lưu" : room ? "Đã lưu mọi thay đổi" : ""}
                        </span>
                    )}
                    <div className={form.saveActions}>
                        {room && dirty && (
                            <button type="button" className={controls.buttonGhost} onClick={() => setValues(initial)}>
                                Huỷ thay đổi
                            </button>
                        )}
                        <button type="submit" className={controls.button} disabled={saving || (room !== null && !dirty)}>
                            {saving ? "Đang lưu..." : room ? "Lưu thay đổi" : "Tạo phòng"}
                        </button>
                    </div>
                </div>
            )}
            {!canEdit && error && <p className={controls.error}>{error}</p>}
        </form>
    );
}
