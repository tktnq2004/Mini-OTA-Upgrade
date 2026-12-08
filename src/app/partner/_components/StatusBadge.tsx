"use client";

import type { BookingPaymentStatus } from "@/lib/booking/resources";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { STATUS_LABEL_KEY, STATUS_TONE, type StatusTone } from "@/lib/partner/bookings";
import styles from "../partner.module.css";

const TONE_CLASS: Record<StatusTone, string> = {
    success: styles.toneSuccess,
    warning: styles.toneWarning,
    neutral: styles.toneNeutral,
    danger: styles.toneDanger,
};

// Nhãn trạng thái thanh toán của 1 đơn đặt phòng.
export default function StatusBadge({ status }: { status: BookingPaymentStatus }) {
    const { t } = useLanguage();
    return <span className={`${styles.badge} ${TONE_CLASS[STATUS_TONE[status]]}`}>{t(STATUS_LABEL_KEY[status])}</span>;
}
