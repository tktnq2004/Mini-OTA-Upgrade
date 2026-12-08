"use client";

import { useState } from "react";
import controls from "@/styles/controls.module.css";
import Pagination from "@/components/Pagination/Pagination";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { AdminApiError } from "@/lib/admin/apiClient";
import { formatDateVn, formatPrice } from "@/lib/format";
import {
    bookingCode,
    bookingNights,
    bookingTotal,
    isCancelled,
    matchesQuery,
    stageOf,
    type BookingStage,
} from "@/lib/partner/bookings";
import { cancelBooking } from "@/lib/partner/resources";
import type { PartnerBooking } from "@/lib/partner/types";
import { todayIso } from "@/lib/searchFilters";
import StatusBadge from "../../_components/StatusBadge";
import { usePartnerBookings } from "../../_lib/usePartnerBookings";
import styles from "../../partner.module.css";

const PAGE_SIZE = 10;

const STAGES: { key: BookingStage; labelKey: string }[] = [
    { key: "upcoming", labelKey: "partner.bookings.stage.upcoming" },
    { key: "staying", labelKey: "partner.bookings.stage.staying" },
    { key: "departed", labelKey: "partner.bookings.stage.departed" },
    { key: "cancelled", labelKey: "partner.bookings.stage.cancelled" },
];

export default function PartnerBookingsPage() {
    const { hasPermission } = useAdminAccess();
    const { t, language } = useLanguage();
    const { bookings, loading, error, reload } = usePartnerBookings();
    const [today] = useState(todayIso);
    const [stage, setStage] = useState<BookingStage>("upcoming");
    const [query, setQuery] = useState("");
    const [pageNo, setPageNo] = useState(1);
    const [selectedId, setSelectedId] = useState<number | null>(null);

    const counts = Object.fromEntries(
        STAGES.map((s) => [s.key, bookings.filter((b) => stageOf(b, today) === s.key).length])
    ) as Record<BookingStage, number>;

    // Sắp đến: gần ngày nhận nhất lên đầu; các nhóm khác: mới nhất lên đầu.
    const filtered = bookings
        .filter((b) => stageOf(b, today) === stage && matchesQuery(b, query))
        .sort((a, b) => (stage === "upcoming" ? a.checkIn.localeCompare(b.checkIn) : b.checkIn.localeCompare(a.checkIn)));
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const currentPage = Math.min(pageNo, totalPages);
    const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
    const selected = bookings.find((b) => b.bookingId === selectedId) ?? null;

    const changeStage = (next: BookingStage) => {
        setStage(next);
        setPageNo(1);
        setSelectedId(null);
    };

    return (
        <div>
            <header className={styles.header}>
                <div>
                    <h1 className={styles.title}>{t("partner.nav.bookings")}</h1>
                    <p className={styles.subtitle}>{t("partner.bookings.subtitle")}</p>
                </div>
            </header>

            <div className={styles.toolbar}>
                <div className={styles.tabs} role="tablist" aria-label={t("partner.bookings.stageAria")}>
                    {STAGES.map((s) => (
                        <button
                            key={s.key}
                            type="button"
                            role="tab"
                            aria-selected={stage === s.key}
                            className={stage === s.key ? styles.tabActive : styles.tab}
                            onClick={() => changeStage(s.key)}
                        >
                            {t(s.labelKey)} · {loading ? "…" : counts[s.key]}
                        </button>
                    ))}
                </div>
                <div className={styles.toolbarRight}>
                    <input
                        type="search"
                        className={`${controls.input} ${styles.compactInput}`}
                        placeholder={t("partner.bookings.searchPlaceholder")}
                        aria-label={t("partner.bookings.searchAria")}
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setPageNo(1);
                        }}
                    />
                </div>
            </div>

            {error && <p className={controls.error}>{t(error)}</p>}

            <div className={styles.split}>
                <section className={`${styles.cardFlush} ${styles.splitMain}`}>
                    {pageRows.length === 0 ? (
                        <p className={styles.empty}>{loading ? t("common.loading") : t("partner.bookings.empty")}</p>
                    ) : (
                        <div className={styles.tableWrap}>
                            <table className={styles.table}>
                                <thead>
                                    <tr>
                                        <th>{t("partner.col.codeGuest")}</th>
                                        <th>{t("partner.col.inOut")}</th>
                                        <th>{t("partner.col.room")}</th>
                                        <th className={styles.num}>{t("partner.col.total")}</th>
                                        <th>{t("partner.col.payment")}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {pageRows.map((b) => (
                                        <tr
                                            key={b.bookingId}
                                            className={`${styles.rowButton} ${b.bookingId === selectedId ? styles.rowActive : ""}`}
                                            onClick={() => setSelectedId(b.bookingId)}
                                        >
                                            <td>
                                                {/* Nút thật để chọn đơn bằng bàn phím; cả hàng vẫn bấm được bằng chuột. */}
                                                <button
                                                    type="button"
                                                    className={styles.rowSelect}
                                                    aria-pressed={b.bookingId === selectedId}
                                                    onClick={() => setSelectedId(b.bookingId)}
                                                >
                                                    <span className={styles.cellMain}>{b.guestFullName || "—"}</span>
                                                    <span className={styles.cellSub}>{bookingCode(b)}</span>
                                                </button>
                                            </td>
                                            <td>
                                                {formatDateVn(b.checkIn, language)} – {formatDateVn(b.checkOut, language)}
                                            </td>
                                            <td>{b.rooms.map((r) => r.roomName).join(", ")}</td>
                                            <td className={styles.num}>{formatPrice(bookingTotal(b))}</td>
                                            <td>
                                                <StatusBadge status={b.paymentStatus} />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    {totalPages > 1 && (
                        <div className={styles.tableFoot}>
                            <span>
                                {t("partner.bookings.range", {
                                    from: (currentPage - 1) * PAGE_SIZE + 1,
                                    to: Math.min(currentPage * PAGE_SIZE, filtered.length),
                                    total: filtered.length,
                                })}
                            </span>
                            <Pagination page={currentPage} totalPages={totalPages} onChange={setPageNo} />
                        </div>
                    )}
                </section>

                {/* Chỉ mở khung chi tiết khi đã chọn đơn — chưa chọn thì bảng dùng hết bề ngang. */}
                {selected && (
                    <div className={styles.splitSide}>
                        <BookingDetail
                            booking={selected}
                            canCancel={hasPermission("BOOKING_CANCEL_ROOM") && !isCancelled(selected)}
                            onClose={() => setSelectedId(null)}
                            onCancelled={reload}
                        />
                    </div>
                )}
            </div>
        </div>
    );
}

interface BookingDetailProps {
    booking: PartnerBooking;
    canCancel: boolean;
    onClose: () => void;
    onCancelled: () => Promise<void>;
}

function BookingDetail({ booking, canCancel, onClose, onCancelled }: BookingDetailProps) {
    const { t, language } = useLanguage();
    const [cancelling, setCancelling] = useState(false);
    const [error, setError] = useState("");
    const nights = bookingNights(booking);

    const handleCancel = async () => {
        if (!confirm(t("partner.bookings.confirmCancel", { code: bookingCode(booking), guest: booking.guestFullName || t("partner.col.guest") }))) return;
        setCancelling(true);
        setError("");
        try {
            await cancelBooking(booking.bookingId);
            await onCancelled();
        } catch (e) {
            setError(e instanceof AdminApiError ? e.message : t("partner.bookings.cancelFailed"));
        } finally {
            setCancelling(false);
        }
    };

    return (
        <aside className={styles.panel} aria-label={t("partner.bookings.detailAria", { code: bookingCode(booking) })}>
            <div className={styles.panelHead}>
                <div>
                    <p className={styles.cellSub}>
                        {t("partner.bookings.code", { code: bookingCode(booking) })}
                        {booking.bookingDate
                            ? ` · ${t("partner.bookings.bookedOn", { date: formatDateVn(booking.bookingDate, language) })}`
                            : ""}
                    </p>
                    <h2 className={styles.panelTitle}>{booking.guestFullName || t("partner.col.guest")}</h2>
                </div>
                <button type="button" className={styles.closeButton} onClick={onClose} aria-label={t("partner.bookings.closeDetail")}>
                    ×
                </button>
            </div>

            <StatusBadge status={booking.paymentStatus} />

            <div className={styles.dateChips}>
                <div className={styles.dateChip}>
                    <span className={styles.sectionLabel}>{t("partner.bookings.checkIn")}</span>
                    {formatDateVn(booking.checkIn, language)}
                </div>
                <div className={styles.dateChip}>
                    <span className={styles.sectionLabel}>{t("partner.bookings.checkOut")}</span>
                    {formatDateVn(booking.checkOut, language)}
                </div>
            </div>

            <div className={styles.lines}>
                <p className={styles.sectionLabel}>{t("partner.col.guest")}</p>
                <span>{booking.guestPhone || t("partner.bookings.noPhone")}</span>
                <span>{booking.guestEmail || t("partner.bookings.noEmail")}</span>
            </div>

            <div className={styles.lines}>
                <p className={styles.sectionLabel}>{t("partner.col.room")}</p>
                {booking.rooms.map((r) => (
                    <div key={r.roomId} className={styles.lineRow}>
                        <span>
                            {r.roomName} × {t("hotel.nightsSuffix", { count: nights })}
                        </span>
                        <span>{formatPrice(r.pricePerNight * nights)}</span>
                    </div>
                ))}
                <div className={styles.totalRow}>
                    <span>{t("partner.col.total")}</span>
                    <span>{formatPrice(bookingTotal(booking))}</span>
                </div>
            </div>

            {booking.paymentStatus === "Pending" && booking.expirationTime && (
                <p className={styles.notice}>
                    {t("partner.bookings.holdExpires", {
                        date: formatDateVn(booking.expirationTime, language),
                        time: booking.expirationTime.slice(11, 16),
                    })}
                </p>
            )}

            {error && <p className={controls.error}>{error}</p>}
            {canCancel && (
                <button type="button" className={styles.dangerButton} onClick={handleCancel} disabled={cancelling}>
                    {cancelling ? t("bookings.cancelling") : t("partner.bookings.cancelThis")}
                </button>
            )}
        </aside>
    );
}
