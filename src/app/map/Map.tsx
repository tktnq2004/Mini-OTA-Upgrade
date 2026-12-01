"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import SiteHeader from "@/components/SiteHeader/SiteHeader";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { useHotelFilters } from "@/hooks/useHotelFilters";
import { useHotelSearch } from "@/hooks/useHotelSearch";
import LoadError from "@/components/LoadError/LoadError";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useMapInstance } from "./_hooks/useMapInstance";
import MapOverlay from "./_components/MapOverlay";
import HotelListSidebar from "./_components/HotelListSidebar";
import { PROVINCE_ZOOM, VIETNAM_CENTER, VIETNAM_ZOOM, WARD_ZOOM } from "./_lib/mapConstants";
import { searchItemToHotel, type MapView } from "@/lib/hotels/search";
import type { Hotel } from "@/lib/hotels/types";

// Số khách sạn tối đa mỗi lần tìm (giới hạn của backend) — đủ để vẽ marker vùng đang xem.
const MAP_SEARCH_SIZE = 100;

// Bấm 1 khách sạn trong danh sách -> bay tới mức zoom này.
const HOTEL_ZOOM = 16;
import styles from "./Map.module.css";

export default function MapView() {
    const searchParams = useSearchParams();
    const { t, language } = useLanguage();

    const {
        filters,
        bounds,
        setBounds,
        selectedProvince,
        handleFilterSubmit,
        nearby,
        startNearbySearch,
        bookHotel,
    } = useHotelFilters(searchParams, "/map", { loadHotels: false });

    // Trang /map CHỈ dùng API tìm kiếm (POST /dev/hotels/search): marker + danh sách gợi ý
    // đều từ 1 lời gọi, gọi lại khi đổi tên / tỉnh / xã và MỖI lần bản đồ di chuyển.
    const [searchQuery, setSearchQuery] = useState("");
    // API tìm kiếm CHỈ được gọi khi tỉnh / xã (dropdown) hoặc tên đổi — kéo/zoom bản đồ
    // KHÔNG tự gọi API (trừ khi tỉnh, xã, tên đều trống — xem followDrag). Bản đồ tự bay
    // tới tỉnh/xã vừa chọn cũng không gọi.
    //  - mapView: khung nhìn mới nhất do người dùng kéo/zoom (hoặc bay tới vị trí
    //    "Tìm quanh đây"); chỉ lưu lại, không gửi ngay.
    //  - sentView: khung nhìn gửi kèm lời gọi, chốt tại lúc tên đổi (= mapView lúc đó);
    //    đổi tỉnh/xã -> null (khung cũ ở chỗ khác, lọc kèm sẽ ra rỗng).
    const [mapReady, setMapReady] = useState(false);
    const [mapView, setMapView] = useState<MapView | null>(null);
    const [sentView, setSentView] = useState<MapView | null>(null);
    const handleMapViewChange = (view: MapView, byUser: boolean) => {
        setMapReady(true);
        if (byUser || nearby) setMapView(view);
    };

    const areaKey = `${filters.provinceId ?? ""}|${filters.wardId ?? ""}`;
    const [lastAreaKey, setLastAreaKey] = useState(areaKey);
    const [lastQuery, setLastQuery] = useState(searchQuery);
    if (areaKey !== lastAreaKey || searchQuery !== lastQuery) {
        const areaChanged = areaKey !== lastAreaKey;
        setLastAreaKey(areaKey);
        setLastQuery(searchQuery);
        if (areaChanged) setMapView(null);
        setSentView(areaChanged ? null : mapView);
    }
    // "Tìm quanh đây": gọi 1 lần khi bản đồ đã bay tới vị trí GPS (cần khung nhìn + tâm).
    if (nearby && !sentView && mapView) {
        setSentView(mapView);
    }
    // Ngoại lệ: KHÔNG chọn tỉnh, xã và ô tên trống -> chỉ còn bản đồ để lọc, nên MỖI lần
    // kéo/zoom đều gọi API với khung nhìn mới.
    const followDrag = !filters.provinceId && !filters.wardId && !searchQuery.trim();
    if (followDrag && mapView && mapView !== sentView) {
        setSentView(mapView);
    }

    // Cách backend dùng khung nhìn tuỳ lựa chọn (ReqSearchHotelDTO): chỉ có tỉnh -> bỏ
    // qua khung nhìn (tâm vẫn dùng cho NEARBY); có xã hoặc không chọn gì -> lọc theo khung.
    const search = useHotelSearch(
        {
            name: searchQuery,
            provinceId: filters.provinceId,
            wardId: filters.wardId,
            mapView: sentView,
            size: MAP_SEARCH_SIZE,
        },
        // Đợi bản đồ tải xong; "Tìm quanh đây" thì đợi bản đồ bay tới vị trí GPS rồi mới gọi.
        mapReady && !(nearby && !sentView),
        true // "Xem tất cả" (không chọn gì) vẫn gọi: duyệt toàn bộ
    );
    const shownResult = search.result ?? search.lastResult;
    const hotels = useMemo<Hotel[]>(
        () => (shownResult?.items ?? []).flatMap((item) => searchItemToHotel(item) ?? []),
        [shownResult]
    );
    const loading = !mapReady || (search.loading && !search.lastResult);

    // Đo mép dưới của lớp overlay (thanh tìm kiếm) để popup marker biết chỗ
    // nào đang bị che mà tránh mở lên đó — xem _components/popupAnchor.ts.
    const overlayRef = useRef<HTMLDivElement | null>(null);

    const { mapContainerRef, flyTo, focusHotel } = useMapInstance({
        initialProvinceId: filters.provinceId,
        hotels,
        language,
        bookLabel: t("map.viewRoomsAndBook"),
        noPriceLabel: t("map.viewHotelMarker"),
        onBookHotel: bookHotel,
        onViewportChange: setBounds,
        onMapViewChange: handleMapViewChange,
        getOverlayBottomPx: () => overlayRef.current?.getBoundingClientRect().bottom ?? 0,
    });

    const { isLocating, geoError, findNearby } = useGeolocation({
        t,
        onLocate: startNearbySearch,
        flyTo,
    });

    // /map?nearby=1 (vd. nút "Tìm quanh tôi" ở trang chủ): tự chạy "Tìm quanh đây" đúng 1 lần.
    const wantsNearby = searchParams.get("nearby") === "1";
    const nearbyStartedRef = useRef(false);
    useEffect(() => {
        if (!wantsNearby || nearbyStartedRef.current) return;
        nearbyStartedRef.current = true;
        findNearby();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [wantsNearby]);

    // Bay bản đồ tới tỉnh/thành khi bộ lọc địa điểm đổi. Phụ thuộc cả wardId
    // để đổi xã (giữ nguyên tỉnh) cũng bay lại. Dữ liệu xã chưa có toạ độ riêng nên vẫn bay
    // tới tâm tỉnh, nhưng zoom sâu hơn khi đã chọn xã cụ thể để người dùng
    // thấy rõ có phản hồi. Bỏ qua khi đang "Tìm quanh đây" — useGeolocation đã
    // tự bay tới vị trí GPS (startNearbySearch xoá provinceId, nếu không chặn
    // ở đây sẽ bị kéo ngược về tâm Việt Nam).
    // Theo dõi "có đang lọc theo khung nhìn không" (boolean) thay vì cả object
    // bounds — bounds đổi mỗi lần kéo, nhưng effect chỉ cần biết lúc bật/tắt.
    const hasBounds = bounds !== null;
    useEffect(() => {
        if (hasBounds || nearby) return;

        if (selectedProvince && Number.isFinite(selectedProvince.lat)) {
            flyTo([selectedProvince.lng, selectedProvince.lat], filters.wardId ? WARD_ZOOM : PROVINCE_ZOOM);
        } else {
            flyTo(VIETNAM_CENTER, VIETNAM_ZOOM);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filters.provinceId, filters.wardId, hasBounds, nearby]);

    const resultLabel = (() => {
        if (hasBounds) return t("map.inThisArea");
        if (nearby) return t("map.withinRadius", { radius: nearby.radiusKm });
        return selectedProvince ? t("map.at", { place: selectedProvince.name }) : t("map.nationwide");
    })();

    const shortDate = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
    const searchSummary = [
        selectedProvince?.name ?? t("search.provinceAllOption"),
        `${shortDate(filters.checkin)} – ${shortDate(filters.checkout)}`,
        t("search.guestsValue", { count: filters.guests }),
    ].join(" · ");

    // "Xem tất cả" -> mở danh sách khách sạn bên phải (cùng kết quả với marker), có nút đóng.
    const [listOpen, setListOpen] = useState(false);
    const listItems = shownResult?.items ?? [];

    return (
        <div className={styles.page}>
            <SiteHeader />

            <main id="main" className={styles.mapArea} data-list-open={listOpen || undefined}>
                <div ref={mapContainerRef} className={styles.mapContainer} />

                <div ref={overlayRef}>
                    <MapOverlay
                        filters={filters}
                        onFilterSubmit={handleFilterSubmit}
                        submitLabel={t("search.submitFind")}
                        searchQuery={searchQuery}
                        onSearchQueryChange={setSearchQuery}
                        // Chọn 1 gợi ý -> bản đồ bay thẳng tới vị trí khách sạn đó + mở popup.
                        onSelectHotel={(item) => {
                            const hotel = searchItemToHotel(item);
                            if (hotel) focusHotel(hotel, HOTEL_ZOOM);
                            else bookHotel(item.hotelId); // không có toạ độ -> mở trang khách sạn
                        }}
                        searchState={search}
                        onFindNearby={findNearby}
                        isLocating={isLocating}
                        geoError={geoError}
                        loading={loading}
                        resultCount={hotels.length}
                        resultLabel={resultLabel}
                        searchSummary={searchSummary}
                        canShowAll={!loading && listItems.length > 0}
                        listOpen={listOpen}
                        onToggleList={() => setListOpen((open) => !open)}
                        t={t}
                    />
                </div>

                {listOpen && (
                    <div id="map-hotel-list">
                        <HotelListSidebar
                            items={listItems}
                            title={`${listItems.length} ${t("map.hotelsSuffix")}${resultLabel}`}
                            onClose={() => setListOpen(false)}
                            onFocusHotel={(item) => {
                                const hotel = searchItemToHotel(item);
                                if (hotel) focusHotel(hotel, HOTEL_ZOOM);
                            }}
                            onBook={(item) => bookHotel(item.hotelId)}
                            t={t}
                        />
                    </div>
                )}

                {search.error && (
                    <div className={styles.mapError}>
                        <LoadError compact onRetry={search.retry} />
                    </div>
                )}
            </main>
        </div>
    );
}
