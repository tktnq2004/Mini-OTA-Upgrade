"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useAccount } from "@/components/auth/AccountProvider";
import { getMyBookings } from "@/lib/auth/resources";
import type { MyBooking } from "@/lib/auth/types";
import { syncPayment } from "@/lib/booking/payment";

// Còn booking chờ thanh toán thì hỏi lại định kỳ — hết hạn giữ chỗ cron backend huỷ,
// trả ở tab khác thì webhook đổi trạng thái.
const REFRESH_MS = 60_000;

const isPending = (b: MyBooking) => (b.paymentStatus ?? "Pending") === "Pending";

// Booking Pending của phiên hiện tại (khách đăng nhập hoặc khách vãng lai đã xác minh
// OTP), mới nhất trước. Tải lại khi đổi trang, khi quay lại tab và mỗi REFRESH_MS.
export function usePendingBookings(enabled: boolean) {
    const { user } = useAccount();
    const pathname = usePathname();
    const [bookings, setBookings] = useState<MyBooking[]>([]);
    // Mỗi booking chỉ nhờ backend đối soát Stripe 1 lần trong phiên trình duyệt.
    const synced = useRef(new Set<number>());

    const load = useCallback(async () => {
        if (!enabled) return;
        try {
            const pending = (await getMyBookings()).filter(isPending).sort((a, b) => b.id - a.id);
            setBookings(pending);
            // Đã có PaymentIntent: có thể khách trả xong mà webhook chưa tới.
            pending
                .filter((b) => (b.stripePaymentIntentId ?? b.stripePaymentId) && !synced.current.has(b.id))
                .forEach((b) => {
                    synced.current.add(b.id);
                    syncPayment(b.id)
                        .then((res) => {
                            if (res.paymentStatus !== "Pending") {
                                setBookings((cur) => cur.filter((x) => x.id !== res.bookingId));
                            }
                        })
                        .catch(() => {});
                });
        } catch {
            // Phiên hết hạn (401) hoặc lỗi mạng: không nhắc gì còn hơn nhắc sai.
            setBookings([]);
        }
    }, [enabled]);

    useEffect(() => {
        void load(); // eslint-disable-line react-hooks/set-state-in-effect -- tải danh sách từ API, một external system
    }, [load, user, pathname]);

    useEffect(() => {
        if (!enabled) return;
        const onVisible = () => {
            if (document.visibilityState === "visible") void load();
        };
        document.addEventListener("visibilitychange", onVisible);
        return () => document.removeEventListener("visibilitychange", onVisible);
    }, [enabled, load]);

    const hasPending = bookings.length > 0;
    useEffect(() => {
        if (!enabled || !hasPending) return;
        const timer = window.setInterval(() => void load(), REFRESH_MS);
        return () => window.clearInterval(timer);
    }, [enabled, hasPending, load]);

    return enabled && user ? bookings : [];
}
