import { unwrapResponse } from "@/lib/api/public";
import type { Hotel } from "./types";

// Tìm khách sạn theo tên khi đang gõ (Elasticsearch) — POST /api/v1/dev/hotels/search
// (qua proxy /api/hotel-search). Body khớp ĐÚNG ReqSearchHotelDTO của backend: luôn gửi
// đủ 11 trường, trường không có giá trị gửi null (null = "không gửi", không bao giờ là 0).
// Kết quả đã đúng thứ tự hiển thị: KHÔNG sắp xếp lại ở client.

export type HotelSearchMatchType = "NAME_MATCH" | "FUZZY_MATCH" | "NEARBY" | "BROWSE";

// Khung nhìn bản đồ hiện tại. MapLibre trả center dạng [lon, lat] nên
// centerLat = center[1], centerLon = center[0].
export interface MapView {
  north: number;
  south: number;
  east: number;
  west: number;
  centerLat: number;
  centerLon: number;
}

export interface HotelSearchRequest {
  name: string | null;
  provinceId: string | null;
  wardId: string | null;
  north: number | null;
  south: number | null;
  east: number | null;
  west: number | null;
  centerLat: number | null;
  centerLon: number | null;
  page: number | null;
  size: number | null;
}

export interface HotelSearchItem {
  hotelId: number;
  name: string;
  address: string;
  wardId: string | null;
  wardName: string | null;
  provinceId: string | null;
  provinceName: string | null;
  lat: number | null;
  lon: number | null;
  // Chỉ có khi matchType = NEARBY (khoảng cách tới tâm bản đồ, km).
  distanceKm: number | null;
}

export interface HotelSearchResult {
  matchType: HotelSearchMatchType;
  items: HotelSearchItem[];
  page: number;
  size: number;
  hasNext: boolean;
}

export interface HotelSearchInput {
  name?: string | null;
  provinceId?: string | null;
  wardId?: string | null;
  // Bản đồ đang thấy (chỉ trang /map có); không có -> gửi null hết.
  mapView?: MapView | null;
  page?: number | null;
  size?: number | null;
}

const blankToNull = (value: string | null | undefined): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

// Làm tròn 6 chữ số (~0,1 m): sai khác vụn sau mỗi lần bản đồ dừng không tạo ra
// truy vấn "mới" -> không gọi API trùng.
const finiteOrNull = (value: number | null | undefined): number | null =>
  typeof value === "number" && Number.isFinite(value) ? Math.round(value * 1e6) / 1e6 : null;

// Dựng body đầy đủ 11 trường. Tên: trim + gộp khoảng trắng. Mã tỉnh/xã giữ nguyên chuỗi
// (số 0 ở đầu). Khung nhìn chỉ gửi khi đủ cả 4 cạnh hợp lệ (south < north); tâm chỉ gửi
// khi đủ cả lat lẫn lon — backend từ chối 400 nếu chỉ gửi một phần.
export function buildHotelSearchRequest({
  name,
  provinceId,
  wardId,
  mapView,
  page,
  size,
}: HotelSearchInput): HotelSearchRequest {
  const bounds = mapView
    ? [mapView.north, mapView.south, mapView.east, mapView.west].map(finiteOrNull)
    : [null, null, null, null];
  const [north, south, east, west] = bounds;
  const hasBox = bounds.every((v) => v !== null) && (south as number) < (north as number);
  const centerLat = finiteOrNull(mapView?.centerLat);
  const centerLon = finiteOrNull(mapView?.centerLon);
  const hasCenter = centerLat !== null && centerLon !== null;

  return {
    name: blankToNull(name?.replace(/\s+/g, " ")),
    provinceId: blankToNull(provinceId),
    wardId: blankToNull(wardId),
    north: hasBox ? north : null,
    south: hasBox ? south : null,
    east: hasBox ? east : null,
    west: hasBox ? west : null,
    centerLat: hasCenter ? centerLat : null,
    centerLon: hasCenter ? centerLon : null,
    page: page ?? null,
    size: size ?? null,
  };
}

// Không có tên, không chọn khu vực, không có bản đồ -> bỏ qua lời gọi.
export function isEmptyHotelSearch(req: HotelSearchRequest): boolean {
  return !req.name && !req.provinceId && !req.wardId && req.north === null && req.centerLat === null;
}

export async function searchHotels(req: HotelSearchRequest, signal?: AbortSignal): Promise<HotelSearchResult> {
  const res = await fetch("/api/hotel-search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
    cache: "no-store",
    signal,
  });
  const data = await unwrapResponse<HotelSearchResult | null>(res);
  return {
    matchType: data?.matchType ?? "BROWSE",
    items: Array.isArray(data?.items) ? data.items : [],
    page: data?.page ?? 0,
    size: data?.size ?? 20,
    hasNext: Boolean(data?.hasNext),
  };
}

// Kết quả tìm kiếm -> Hotel cho marker / popup trên bản đồ. Index tìm kiếm không có ảnh
// và giá trung bình -> image rỗng (popup hiện ảnh dự phòng), averagePrice null (marker
// hiện nhãn "Xem" thay cho giá). Bỏ khách sạn không có toạ độ.
export function searchItemToHotel(item: HotelSearchItem): Hotel | null {
  if (item.lat == null || item.lon == null) return null;
  return {
    id: item.hotelId,
    name: item.name,
    address: item.address,
    image: "",
    latitude: String(item.lat),
    longitude: String(item.lon),
    ward: {
      id: item.wardId ?? "",
      name: item.wardName ?? "",
      province: { id: item.provinceId ?? "", name: item.provinceName ?? "" },
    },
    averagePrice: null,
  };
}
