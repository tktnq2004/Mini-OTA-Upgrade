"use client";

import { useState } from "react";
import Link from "next/link";
import controls from "@/styles/controls.module.css";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { formatPrice } from "@/lib/format";
import { bookingCode, bookingNights, bookingTotal, isCancelled, stageOf } from "@/lib/partner/bookings";
import { addDaysIso, todayIso } from "@/lib/searchFilters";
import { usePartnerHotel } from "../_components/PartnerHotelProvider";
import StatusBadge from "../_components/StatusBadge";
import { usePartnerBookings } from "../_lib/usePartnerBookings";
import styles from "../partner.module.css";

const NEW_BOOKING_DAYS = 7;

// Tổng quan trong ngày — mọi con số tính từ danh sách đơn của hotel (GET /owner/bookings).
export default function PartnerDashboardPage() {
    const { hasPermission } = useAdminAccess();
    const { t, language } = useLanguage();
    const { hotel } = usePartnerHotel();
    const { bookings, loading, error } = usePartnerBookings();
    const [today] = useState(todayIso);
    // Giữ mốc thời gian 1 lần (lazy init) — định dạng theo ngôn ngữ đang chọn lúc render.
    const [now] = useState(() => new Date());
    const todayLabel = now.toLocaleDateString(language === "en" ? "en-US" : "vi-VN", {
        weekday: "long",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    });

    const active = bookings.filter((b) => !isCancelled(b));
    const arrivals = active.filter((b) => b.checkIn === today);
    const departures = active.filter((b) => b.checkOut === today);
    const since = addDaysIso(today, -NEW_BOOKING_DAYS);
    const recent = active.filter((b) => (b.bookingDate ?? "").slice(0, 10) >= since);
    const recentRevenue = recent.reduce((sum, b) => sum + bookingTotal(b), 0);
    // Chỉ đơn còn liên quan (chưa trả phòng) — đơn cũ chưa thanh toán không còn việc gì để làm.
    const pending = bookings.filter((b) => b.paymentStatus === "Pending" && stageOf(b, today) !== "departed");
    const paidArrivals = arrivals.filter((b) => b.paymentStatus === "Completed").length;

    // Việc cần làm: thiếu ảnh làm trang khách sạn kém hấp dẫn.
    const roomsWithoutPhoto = (hotel?.rooms ?? []).filter((r) => !r.thumbnail);
    const canEditHotel = hasPermission("HOTEL_UPDATE_OWN");
    const canEditRooms = hasPermission("ROOM_UPDATE_OWN");
    const todos = [
        hotel && !hotel.image && canEditHotel
            ? { text: t("partner.overview.todoHotelPhoto"), href: "/partner/hotel", action: t("partner.overview.addPhoto") }
            : null,
        roomsWithoutPhoto.length > 0 && canEditRooms
            ? {
                  text: t("partner.overview.todoRoomPhotos", { count: roomsWithoutPhoto.length }),
                  href: "/partner/rooms",
                  action: t("common.edit"),
              }
            : null,
    ].filter((todo) => todo !== null);

    const value = (n: number) => (loading ? "…" : String(n));

    return (
        <div>
            <header className={styles.header}>
                <div>
                    <p className={styles.eyebrow}>{todayLabel}</p>
                    <h1 className={styles.title}>{hotel ? t("partner.overview.todayAt", { name: hotel.name }) : t("partner.nav.overview")}</h1>
                </div>
                <Link href="/partner/bookings" className={controls.button}>
                    {t("partner.overview.viewAllBookings")}
                </Link>
            </header>

            {error && <p className={controls.error}>{t(error)}</p>}

            <section className={styles.stats} aria-label={t("partner.overview.statsAria")}>
                <div className={styles.stat}>
                    <span className={styles.statLabel}>{t("partner.overview.arrivalsToday")}</span>
                    <span className={styles.statValue}>{value(arrivals.length)}</span>
                    <span className={styles.statHint}>{t("partner.overview.paidAhead", { count: paidArrivals })}</span>
                </div>
                <div className={styles.stat}>
                    <span className={styles.statLabel}>{t("partner.overview.departuresToday")}</span>
                    <span className={styles.statValue}>{value(departures.length)}</span>
                    <span className={styles.statHint}>{t("partner.overview.freeFromNoon")}</span>
                </div>
                <div className={styles.stat}>
                    <span className={styles.statLabel}>{t("partner.overview.newBookings", { days: NEW_BOOKING_DAYS })}</span>
                    <span className={styles.statValue}>{value(recent.length)}</span>
                    <span className={styles.statHint}>{t("partner.overview.totalValue", { amount: formatPrice(recentRevenue) })}</span>
                </div>
                <div className={styles.stat}>
                    <span className={styles.statLabel}>{t("partner.bookingStatus.Pending")}</span>
                    <span className={styles.statValue}>{value(pending.length)}</span>
                    <span className={styles.statHint}>{t("partner.overview.unpaidHint")}</span>
                </div>
            </section>

            <div className={styles.split}>
                <section className={`${styles.cardFlush} ${styles.splitMain}`}>
                    <div className={styles.cardHeadPadded}>
                        <h2 className={styles.cardTitle}>{t("partner.overview.arrivalsTitle")}</h2>
                        <Link href="/partner/bookings" className={styles.link}>
                            {t("partner.overview.openList")}
                        </Link>
                    </div>
                    {arrivals.length === 0 ? (
                        <p className={styles.empty}>{loading ? t("common.loading") : t("partner.overview.noArrivals")}</p>
                    ) : (
                        <div className={styles.tableWrap}>
                            <table className={styles.table}>
                                <thead>
                                    <tr>
                                        <th>{t("partner.col.guest")}</th>
                                        <th>{t("partner.col.room")}</th>
                                        <th>{t("partner.col.nights")}</th>
                                        <th>{t("partner.col.payment")}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {arrivals.map((b) => (
                                        <tr key={b.bookingId}>
                                            <td>
                                                <span className={styles.cellMain}>{b.guestFullName || "—"}</span>
                                                <span className={styles.cellSub}>
                                                    {bookingCode(b)}
                                                    {b.guestPhone ? ` · ${b.guestPhone}` : ""}
                                                </span>
                                            </td>
                                            <td>{b.rooms.map((r) => r.roomName).join(", ")}</td>
                                            <td>{t("hotel.nightsSuffix", { count: bookingNights(b) })}</td>
                                            <td>
                                                <StatusBadge status={b.paymentStatus} />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>

                <div className={`${styles.stack} ${styles.splitSide}`}>
                    <section className={styles.card}>
                        <h2 className={styles.cardTitle}>{t("partner.overview.departuresToday")}</h2>
                        {departures.length === 0 ? (
                            <p className={styles.muted}>{loading ? t("common.loading") : t("partner.overview.noDepartures")}</p>
                        ) : (
                            <div className={styles.lines}>
                                {departures.map((b) => (
                                    <div key={b.bookingId} className={styles.lineRow}>
                                        <span>
                                            <span className={styles.cellMain}>{b.rooms.map((r) => r.roomName).join(", ")}</span>
                                            <span className={styles.cellSub}>{b.guestFullName || bookingCode(b)}</span>
                                        </span>
                                        <span className={styles.cellSub}>{bookingCode(b)}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    {todos.length > 0 && (
                        <section className={styles.card}>
                            <h2 className={styles.cardTitle}>{t("partner.overview.todos")}</h2>
                            {todos.map((todo) => (
                                <div key={todo.href} className={styles.lineRow}>
                                    <span className={styles.muted}>{todo.text}</span>
                                    <Link href={todo.href} className={styles.link}>
                                        {todo.action}
                                    </Link>
                                </div>
                            ))}
                        </section>
                    )}
                </div>
            </div>
        </div>
    );
}
