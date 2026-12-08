import type { Discount, DiscountInput } from "@/lib/admin/types";

export const NAME_MAX = 50;

export const EMPTY_FORM: DiscountInput = {
    hotelId: null,
    name: "",
    discountValue: 10,
    discountUnit: "PERCENT",
    startDate: "",
    endDate: "",
    roomIds: [],
    active: true,
};

export type DiscountStatus = "running" | "upcoming" | "ended" | "paused";

// Key dictionary — component hiển thị bằng t(STATUS_LABEL_KEY[status]).
export const STATUS_LABEL_KEY: Record<DiscountStatus, string> = {
    running: "discounts.status.running",
    upcoming: "discounts.status.upcoming",
    ended: "discounts.status.ended",
    paused: "discounts.status.paused",
};

// today: yyyy-mm-dd. startDate/endDate là đêm đầu/đêm cuối được giảm (bao gồm).
export function statusOf(d: Pick<Discount, "active" | "startDate" | "endDate">, today: string): DiscountStatus {
    if (!d.active) return "paused";
    if (d.endDate < today) return "ended";
    if (d.startDate > today) return "upcoming";
    return "running";
}

export function toInput(d: Discount): DiscountInput {
    return {
        hotelId: d.hotelId,
        name: d.name,
        discountValue: d.discountValue,
        discountUnit: d.discountUnit,
        startDate: d.startDate,
        endDate: d.endDate,
        roomIds: d.roomIds,
        active: d.active,
    };
}

interface ValidateOptions {
    scopeAll: boolean;
    isEditing: boolean;
    needHotel: boolean;
    today: string;
}

// Cùng quy tắc với backend (docs/DISCOUNT_API.md mục 3.6) — chặn sớm ở FE cho
// nhanh, backend vẫn kiểm lại và thông báo lỗi của backend được hiện nguyên văn.
// Trả về KEY dictionary (module thuần, không gọi được hook) — bên gọi dịch bằng
// t(key, { max: NAME_MAX }).
export function validate(form: DiscountInput, { scopeAll, isEditing, needHotel, today }: ValidateOptions): string | null {
    if (needHotel && !form.hotelId) return "discounts.error.hotelRequired";
    const name = form.name.trim();
    if (!name) return "discounts.error.nameRequired";
    if (name.length > NAME_MAX) return "discounts.error.nameTooLong";
    if (!form.discountValue || form.discountValue <= 0) return "discounts.error.valuePositive";
    if (form.discountUnit === "PERCENT" && form.discountValue >= 100) return "discounts.error.percentMax";
    if (form.discountUnit === "FIXED_AMOUNT" && !Number.isInteger(form.discountValue)) return "discounts.error.amountInteger";
    if (!form.startDate || !form.endDate) return "discounts.error.datesRequired";
    if (form.startDate > form.endDate) return "discounts.error.datesOrder";
    if (!isEditing && form.endDate < today) return "discounts.error.endInPast";
    if (!scopeAll && form.roomIds.length === 0) return "discounts.error.roomsRequired";
    return null;
}
