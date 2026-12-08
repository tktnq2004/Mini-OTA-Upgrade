"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRightIcon, BedIcon, CalendarBlankIcon, CreditCardIcon, XIcon } from "@phosphor-icons/react";
import ImageWithFallback from "@/components/ImageWithFallback/ImageWithFallback";
import { useAccount } from "@/components/auth/AccountProvider";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import type { MyBooking } from "@/lib/auth/types";
import { formatDateVn, formatPrice } from "@/lib/format";
import { nightsBetween } from "@/lib/searchFilters";
import { usePendingBookings } from "./usePendingBookings";
import styles from "./PendingPaymentBubble.module.css";

// Trang quản lý không phải của khách; ở /checkout khách đang trong luồng đặt/thanh toán.
const HIDDEN_PREFIXES = ["/admin", "/partner", "/checkout"];

// Cùng đích với thẻ ở /account/bookings: trang thanh toán tự hiện đúng màn theo trạng thái.
const bookingHref = (b: MyBooking) => `/checkout/payment?bookingId=${b.id}`;

// Bong bóng kiểu chat ở góc màn hình: còn booking chờ thanh toán thì hiện kèm số lượng,
// bấm mở khung liệt kê các booking đó; bấm 1 thẻ sang trang thanh toán của booking. Hạn
// giữ chỗ / hết hạn do trang thanh toán hiện (giống thẻ ở /account/bookings).
export default function PendingPaymentBubble() {
    const { t, language } = useLanguage();
    const { user } = useAccount();
    const pathname = usePathname();
    const enabled = Boolean(user) && !HIDDEN_PREFIXES.some((p) => pathname.startsWith(p));
    const bookings = usePendingBookings(enabled);

    const [open, setOpen] = useState(false);

    // Đổi trang hoặc hết booking (trả ở tab khác, bị huỷ) thì đóng khung.
    const [openedAt, setOpenedAt] = useState(pathname);
    if (open && (bookings.length === 0 || openedAt !== pathname)) {
        setOpen(false);
    }

    const rootRef = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLElement>(null);
    const bubbleRef = useRef<HTMLButtonElement>(null);
    const panelId = useId();
    const titleId = useId();

    useEffect(() => {
        if (!open) return;
        panelRef.current?.focus();
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "Escape") return;
            setOpen(false);
            bubbleRef.current?.focus();
        };
        const onPointer = (e: PointerEvent) => {
            if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener("keydown", onKey);
        document.addEventListener("pointerdown", onPointer);
        return () => {
            document.removeEventListener("keydown", onKey);
            document.removeEventListener("pointerdown", onPointer);
        };
    }, [open]);

    if (!enabled || bookings.length === 0) return null;

    const toggle = () => {
        setOpenedAt(pathname);
        setOpen((v) => !v);
    };

    return (
        <div ref={rootRef} className={styles.root}>
            {open && (
                <section
                    ref={panelRef}
                    id={panelId}
                    role="dialog"
                    aria-labelledby={titleId}
                    tabIndex={-1}
                    className={styles.panel}
                >
                    <header className={styles.panelHead}>
                        <span className={styles.panelIcon}>
                            <CreditCardIcon size={18} weight="bold" />
                        </span>
                        <div className={styles.panelHeading}>
                            <h2 id={titleId}>{t("pendingBubble.title")}</h2>
                            <p>{t("pendingBubble.hint")}</p>
                        </div>
                        <button
                            type="button"
                            className={styles.closeButton}
                            aria-label={t("pendingBubble.close")}
                            onClick={() => {
                                setOpen(false);
                                bubbleRef.current?.focus();
                            }}
                        >
                            <XIcon size={16} weight="bold" />
                        </button>
                    </header>

                    <ul className={styles.list}>
                        {bookings.map((b) => {
                            const rooms = b.bookingRooms ?? [];
                            return (
                                <li key={b.id}>
                                    <Link href={bookingHref(b)} className={styles.card} onClick={() => setOpen(false)}>
                                        <span className={styles.cardHead}>
                                            <strong>MO-{b.id}</strong>
                                            <span className={styles.status}>{t("bookings.status.Pending")}</span>
                                        </span>

                                        <span className={styles.meta}>
                                            <CalendarBlankIcon size={13} />
                                            {formatDateVn(b.checkIn, language)} → {formatDateVn(b.checkOut, language)}
                                            <span aria-hidden="true">·</span>
                                            {t("hotel.nightsSuffix", { count: nightsBetween(b.checkIn, b.checkOut) })}
                                        </span>

                                        {rooms.length > 0 && (
                                            <span className={styles.rooms}>
                                                {rooms.map((br) => (
                                                    <span key={br.id} className={styles.room}>
                                                        {br.room?.thumbnail ? (
                                                            <ImageWithFallback
                                                                src={br.room.thumbnail}
                                                                alt=""
                                                                className={styles.roomThumb}
                                                                fallbackClassName={styles.roomThumbFallback}
                                                                fallback={<BedIcon size={13} weight="light" />}
                                                            />
                                                        ) : (
                                                            <span className={styles.roomThumbFallback}>
                                                                <BedIcon size={13} weight="light" />
                                                            </span>
                                                        )}
                                                        <span className={styles.roomName}>{br.room?.name}</span>
                                                        <span className={styles.roomPrice}>
                                                            {formatPrice(br.pricePerNight)} {t("room.perNight")}
                                                        </span>
                                                    </span>
                                                ))}
                                            </span>
                                        )}

                                        <span className={styles.cardFoot}>
                                            <span>{t("wishlist.summaryTotal")}</span>
                                            <strong className={styles.total}>{formatPrice(b.payableAmount ?? b.amount)}</strong>
                                        </span>

                                        <span className={styles.cta}>
                                            {t("bookings.continuePayment")}
                                            <ArrowRightIcon size={13} weight="bold" />
                                        </span>
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>

                    <Link href="/account/bookings" className={styles.viewAll} onClick={() => setOpen(false)}>
                        {t("pendingBubble.viewAll")}
                    </Link>
                </section>
            )}

            <button
                ref={bubbleRef}
                type="button"
                className={styles.bubble}
                aria-expanded={open}
                aria-controls={open ? panelId : undefined}
                aria-label={t("pendingBubble.aria", { count: bookings.length })}
                onClick={toggle}
            >
                {open ? <XIcon size={22} weight="bold" /> : <CreditCardIcon size={24} weight="fill" />}
                {!open && (
                    <span className={styles.count} aria-hidden="true">
                        {bookings.length}
                    </span>
                )}
            </button>
        </div>
    );
}
