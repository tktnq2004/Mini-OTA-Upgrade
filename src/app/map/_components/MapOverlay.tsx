"use client";

import { useState } from "react";
import {
    CaretDownIcon,
    NavigationArrowIcon,
    CircleNotchIcon,
    MagnifyingGlassIcon,
} from "@phosphor-icons/react";
import SearchWidget from "@/components/SearchWidget/SearchWidget";
import HotelNameSearch from "@/components/HotelNameSearch/HotelNameSearch";
import type { HotelSearchItem } from "@/lib/hotels/search";
import type { HotelSearchState } from "@/hooks/useHotelSearch";
import Skeleton from "@/components/Skeleton/Skeleton";
import type { SearchFilters } from "@/lib/searchFilters";
import styles from "../Map.module.css";

interface MapOverlayProps {
    filters: SearchFilters;
    onFilterSubmit: (next: SearchFilters) => void;
    submitLabel: string;
    searchQuery: string;
    onSearchQueryChange: (value: string) => void;
    onSelectHotel: (item: HotelSearchItem) => void;
    // Kết quả tìm kiếm của trang (cùng nguồn với marker) cho danh sách gợi ý.
    searchState: HotelSearchState;
    onFindNearby: () => void;
    isLocating: boolean;
    geoError: string;
    // Đang tải danh sách khách sạn — chip hiện số xương thay vì "0" sai.
    loading: boolean;
    resultCount: number;
    resultLabel: string;
    // Tóm tắt tìm kiếm hiện tại, hiện thay cho cả form khi thu gọn trên mobile.
    searchSummary: string;
    // "Xem tất cả" ở chip kết quả: mở / đóng danh sách khách sạn bên phải.
    canShowAll: boolean;
    listOpen: boolean;
    onToggleList: () => void;
    t: (key: string, params?: Record<string, string | number>) => string;
}

// Lớp UI phủ trên bản đồ: thanh tìm kiếm theo tỉnh/xã, ô tìm theo tên, nút
// tìm quanh đây và chip hiển thị số kết quả. Thuần trình bày — mọi state đến
// từ Map.tsx qua props.
export default function MapOverlay({
    filters,
    onFilterSubmit,
    submitLabel,
    searchQuery,
    onSearchQueryChange,
    onSelectHotel,
    searchState,
    onFindNearby,
    isLocating,
    geoError,
    loading,
    resultCount,
    resultLabel,
    searchSummary,
    canShowAll,
    listOpen,
    onToggleList,
    t,
}: MapOverlayProps) {
    const [searchOpen, setSearchOpen] = useState(false);

    return (
        <div className={styles.overlay}>
            <button
                type="button"
                className={styles.searchToggle}
                aria-expanded={searchOpen}
                aria-controls="map-search-panel"
                aria-label={t("map.editSearch")}
                onClick={() => setSearchOpen((open) => !open)}
            >
                <MagnifyingGlassIcon size={16} weight="bold" />
                <span className={styles.searchSummary}>{searchSummary}</span>
                <CaretDownIcon size={14} weight="bold" className={searchOpen ? styles.caretOpen : undefined} />
            </button>

            <div id="map-search-panel" className={searchOpen ? styles.searchPanelOpen : styles.searchPanel}>
                <SearchWidget
                    variant="bar"
                    initialFilters={filters}
                    onSubmit={(next) => {
                        setSearchOpen(false);
                        onFilterSubmit(next);
                    }}
                    submitLabel={submitLabel}
                    onLocationChange={onFilterSubmit}
                />
            </div>

            <div className={styles.toolRow}>
                <HotelNameSearch
                    value={searchQuery}
                    onChange={onSearchQueryChange}
                    provinceId={filters.provinceId}
                    wardId={filters.wardId}
                    onSelect={onSelectHotel}
                    searchState={searchState}
                    boxClassName={styles.searchBox}
                    inputClassName={styles.searchInput}
                    clearClassName={styles.searchClear}
                />

                {/* Số kết quả nằm bên phải ô tìm theo tên, cùng hàng. */}
                <div className={styles.resultChip} aria-busy={loading || undefined}>
                    <span className={styles.resultText}>
                        {loading ? <Skeleton width={22} height={12} className={styles.resultCountSkeleton} /> : <strong>{resultCount}</strong>}
                        <span>
                            {t("map.hotelsSuffix")}
                            {resultLabel}
                        </span>
                    </span>
                    {canShowAll && (
                        <button
                            type="button"
                            className={styles.clearChip}
                            onClick={onToggleList}
                            aria-expanded={listOpen}
                            aria-controls="map-hotel-list"
                        >
                            {t("map.clearFilter")}
                        </button>
                    )}
                </div>

                <button
                    type="button"
                    className={styles.nearbyButton}
                    onClick={onFindNearby}
                    disabled={isLocating}
                >
                    {isLocating ? (
                        <CircleNotchIcon size={15} weight="bold" className={styles.spin} />
                    ) : (
                        <NavigationArrowIcon size={15} weight="bold" />
                    )}
                    {isLocating ? t("map.locating") : t("map.findNearby")}
                </button>
            </div>

            {geoError && <p className={styles.geoError}>{geoError}</p>}
        </div>
    );
}
