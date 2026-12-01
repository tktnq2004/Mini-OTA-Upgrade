"use client";

import { useEffect, useState } from "react";
import {
    buildHotelSearchRequest,
    isEmptyHotelSearch,
    searchHotels,
    type HotelSearchInput,
    type HotelSearchResult,
} from "@/lib/hotels/search";

const DEBOUNCE_MS = 250;

export interface HotelSearchState {
    // Kết quả của ĐÚNG truy vấn hiện tại (null khi đang tải / lỗi).
    result: HotelSearchResult | null;
    // Kết quả thành công gần nhất (kể cả của truy vấn cũ) — bản đồ giữ marker cũ trong
    // lúc chờ kết quả mới thay vì nhấp nháy trống.
    lastResult: HotelSearchResult | null;
    loading: boolean;
    error: boolean;
    retry: () => void;
}

// Tìm khách sạn khi đang gõ (docs/HotelDevController.md): debounce ~250ms, huỷ request
// cũ bằng AbortController để phản hồi chậm của lần gõ trước không ghi đè kết quả mới.
// Chạy lại khi tên / tỉnh / xã đổi. Bỏ qua lời gọi khi cả tên lẫn tỉnh/xã đều trống.
// enabled = false (vd. dropdown đang đóng) -> không gọi API.
// allowEmpty = vẫn gọi khi không có tên / khu vực / bản đồ (vd. /map bấm "Xem tất cả").
export function useHotelSearch(input: HotelSearchInput, enabled = true, allowEmpty = false): HotelSearchState {
    const req = buildHotelSearchRequest(input);
    const key = JSON.stringify(req);
    const active = enabled && (allowEmpty || !isEmptyHotelSearch(req));

    const [state, setState] = useState<{ key: string; result: HotelSearchResult | null; error: boolean } | null>(
        null
    );
    const [lastResult, setLastResult] = useState<HotelSearchResult | null>(null);
    const [reloadKey, setReloadKey] = useState(0);
    const retry = () => {
        setState(null);
        setReloadKey((k) => k + 1);
    };

    useEffect(() => {
        if (!active) return;
        const controller = new AbortController();
        const timer = setTimeout(() => {
            searchHotels(JSON.parse(key), controller.signal)
                .then((result) => {
                    setState({ key, result, error: false });
                    setLastResult(result);
                })
                .catch((err) => {
                    if (controller.signal.aborted) return;
                    console.error("[hotel-search]", err);
                    setState({ key, result: null, error: true });
                });
        }, DEBOUNCE_MS);
        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [key, active, reloadKey]);

    if (!active) return { result: null, lastResult, loading: false, error: false, retry };
    // Kết quả chỉ được dùng khi khớp đúng truy vấn hiện tại; chưa khớp = đang tải.
    if (state?.key === key) return { result: state.result, lastResult, loading: false, error: state.error, retry };
    return { result: null, lastResult, loading: true, error: false, retry };
}
