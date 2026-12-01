import { NextRequest, NextResponse } from "next/server";
import { getApiBaseUrl } from "@/lib/hotels/config";
import { BACKEND_TIMEOUT_MS, backendUnavailable } from "@/lib/api/backendProxy";

// Proxy POST riêng cho tìm khách sạn theo tên (Elasticsearch) — docs/HotelDevController.md:
//   POST /api/v1/dev/hotels/search  { name?, provinceId?, wardId? }
// Proxy /api/public chỉ mở GET (xem lý do trong route đó) nên endpoint này có route
// riêng, CHỈ chuyển tiếp đúng 1 đường dẫn cố định và đúng các trường của body — không mở
// đường POST tuỳ ý tới backend. Backend chưa cho QUERY qua CORS nên dùng POST.
const SEARCH_PATH = "dev/hotels/search";
// Đúng các trường của ReqSearchHotelDTO; luôn gửi đủ, thiếu/sai kiểu -> null.
const STRING_FIELDS = ["name", "provinceId", "wardId"] as const;
const NUMBER_FIELDS = ["north", "south", "east", "west", "centerLat", "centerLon"] as const;
const INTEGER_FIELDS = ["page", "size"] as const;

export async function POST(req: NextRequest) {
  let input: Record<string, unknown> = {};
  try {
    const parsed = await req.json();
    if (parsed && typeof parsed === "object") input = parsed as Record<string, unknown>;
  } catch {
    // Body rỗng / không phải JSON -> coi như không lọc gì (BROWSE).
  }

  const body: Record<string, string | number | null> = {};
  for (const field of STRING_FIELDS) {
    const value = input[field];
    body[field] = typeof value === "string" && value.trim() ? value : null;
  }
  for (const field of NUMBER_FIELDS) {
    const value = input[field];
    body[field] = typeof value === "number" && Number.isFinite(value) ? value : null;
  }
  for (const field of INTEGER_FIELDS) {
    const value = input[field];
    body[field] = typeof value === "number" && Number.isInteger(value) ? value : null;
  }

  try {
    const backendRes = await fetch(`${getApiBaseUrl()}/${SEARCH_PATH}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
    });
    const text = await backendRes.text();
    const contentType = backendRes.headers.get("content-type") ?? "application/json";
    return new NextResponse(text, { status: backendRes.status, headers: { "content-type": contentType } });
  } catch (err) {
    return backendUnavailable(err, `POST ${SEARCH_PATH}`);
  }
}
