
// VND không có đơn vị lẻ — giá loại phòng có thể là số lẻ (vd. 1443333.33) nên làm tròn khi hiển thị.
export function formatVnd(amount: number): string {
    return `${amount.toLocaleString("vi-VN", { maximumFractionDigits: 0 })} ₫`;
}

// Rút gọn giá cho marker bản đồ — 30.000 -> "30k vnđ", 1.500.000 -> "1,5Tr vnđ"
// (từ 1 triệu trở lên đổi sang đơn vị Tr, làm tròn 1 chữ số thập phân, để
// không hiện số quá dài trong marker chật chỗ). Chỉ dùng ở chỗ cần cực ngắn
// gọn; formatVnd() vẫn dùng đầy đủ ở mọi nơi khác (card phòng, trang chi
// tiết...).
export function formatCompactVnd(amount: number): string {
    if (amount >= 1_000_000) {
        const millions = Math.round(amount / 100_000) / 10;
        return `${millions.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}Tr vnđ`;
    }
    const thousands = Math.round(amount / 1000);
    return `${thousands.toLocaleString("vi-VN")}k vnđ`;
}

// yyyy-mm-dd (hoặc nguyên 1 chuỗi ISO datetime có giờ, kiểu bookingDate trả về
// từ backend) -> ngày hiển thị theo ngôn ngữ đang dùng: "07/10/2026" (vi) hay
// "10/07/2026" (en). Luôn lấy đúng 10 ký tự đầu (phần ngày) trước khi parse,
// để nhận được cả 2 dạng chuỗi mà không lệch múi giờ.
export function formatDateVn(iso: string, locale: "vi" | "en" = "vi"): string {
    if (!iso) return "";
    const datePart = iso.slice(0, 10);
    const d = new Date(`${datePart}T00:00:00`);
    const intlLocale = locale === "en" ? "en-US" : "vi-VN";
    return d.toLocaleDateString(intlLocale, { day: "2-digit", month: "2-digit", year: "numeric" });
}

// Tiêu đề lịch chọn ngày: "Tháng 9 Năm 2026" (vi) / "September 2026" (en).
// month tính từ 1 (khớp định dạng yyyy-mm-dd dùng khắp dự án), không phải 0
// như Date.prototype gốc.
export function formatMonthYear(year: number, month: number, locale: "vi" | "en" = "vi"): string {
    const intlLocale = locale === "en" ? "en-US" : "vi-VN";
    return new Date(year, month - 1, 1).toLocaleDateString(intlLocale, { month: "long", year: "numeric" });
}

// Khoảng cách cho badge "Cách X km" ở danh sách khách sạn — 1 chữ số thập
// phân, đúng dấu phân cách thập phân theo ngôn ngữ (vi: dấu phẩy, en: dấu
// chấm) thay vì toFixed() luôn trả dấu chấm bất kể ngôn ngữ.
export function formatDistanceKm(km: number, locale: "vi" | "en" = "vi"): string {
    const intlLocale = locale === "en" ? "en-US" : "vi-VN";
    return km.toLocaleString(intlLocale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

// Múi giờ của backend (IANA, vd. "Asia/Ho_Chi_Minh", "America/Los_Angeles") — cấu hình bằng
// NEXT_PUBLIC_SERVER_TIME_ZONE trong .env.local, mặc định giờ Việt Nam. Dùng tên IANA thay vì
// offset cố định để tự đúng cả khi múi giờ có giờ mùa hè (DST).
export const SERVER_TIME_ZONE = process.env.NEXT_PUBLIC_SERVER_TIME_ZONE || "Asia/Ho_Chi_Minh";

// Độ lệch (ms) của múi giờ timeZone so với UTC tại thời điểm utcMs.
function zoneOffsetMs(timeZone: string, utcMs: number): number {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone,
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
    }).formatToParts(new Date(utcMs));
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const wallAsUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
    return wallAsUtc - Math.floor(utcMs / 1000) * 1000;
}

// Mốc thời gian backend trả dạng LocalDateTime của Java: "2026-11-15T15:53:11.169122"
// — KHÔNG kèm múi giờ, là giờ địa phương của server (SERVER_TIME_ZONE), phần lẻ giây tới
// 6 chữ số. Date.parse thẳng sẽ hiểu theo múi giờ của TRÌNH DUYỆT (lệch giờ nếu khách ở nơi
// khác) và không đảm bảo nhận >3 chữ số lẻ, nên cắt phần lẻ về mili giây rồi quy đổi từ giờ
// của server. Chuỗi đã có múi giờ (Z / ±hh:mm) thì giữ nguyên. Trả NaN nếu rỗng hoặc không
// parse được; múi giờ cấu hình sai thì dùng giờ Việt Nam.
export function parseServerDateTime(value: string | null | undefined, timeZone: string = SERVER_TIME_ZONE): number {
    if (!value) return NaN;
    const trimmed = value.replace(/(\.\d{3})\d+/, "$1");
    if (/(Z|[+-]\d{2}:?\d{2})$/i.test(value)) return Date.parse(trimmed);
    const wall = Date.parse(trimmed + "Z");
    if (Number.isNaN(wall)) return NaN;
    try {
        // Lần 2 dùng lại offset tại đúng thời điểm kết quả — đúng cả quanh lúc đổi giờ mùa hè.
        const first = wall - zoneOffsetMs(timeZone, wall);
        return wall - zoneOffsetMs(timeZone, first);
    } catch {
        return timeZone === "Asia/Ho_Chi_Minh" ? NaN : parseServerDateTime(value, "Asia/Ho_Chi_Minh");
    }
}
