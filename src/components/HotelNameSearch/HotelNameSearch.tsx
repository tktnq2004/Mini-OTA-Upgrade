"use client";

import { useId, useState } from "react";
import { MagnifyingGlassIcon, XCircleIcon, MapPinIcon, CircleNotchIcon } from "@phosphor-icons/react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { useHotelSearch, type HotelSearchState } from "@/hooks/useHotelSearch";
import type { HotelSearchItem, MapView } from "@/lib/hotels/search";
import styles from "./HotelNameSearch.module.css";

interface HotelNameSearchProps {
    value: string;
    onChange: (value: string) => void;
    // Tỉnh / xã đang chọn ở thanh tìm kiếm — giới hạn phạm vi tìm.
    provinceId: string | null;
    wardId: string | null;
    onSelect: (item: HotelSearchItem) => void;
    // Bản đồ đang thấy (chỉ /map). Đổi khung nhìn (kéo/zoom) -> gọi lại API.
    mapView?: MapView | null;
    // Có truyền = dùng kết quả tìm kiếm của trang cha (vd. /map đã gọi API cho marker),
    // component KHÔNG tự gọi API nữa — tránh gọi trùng.
    searchState?: HotelSearchState;
    // Giữ nguyên giao diện ô tìm của từng trang (Map nổi trên bản đồ, Hotels trên nền trang).
    boxClassName: string;
    inputClassName: string;
    clearClassName: string;
}

// Ô "Tìm theo tên khách sạn" + danh sách gợi ý khi đang gõ, dùng
// POST /api/v1/dev/hotels/search (Elasticsearch) — docs/HotelDevController.md.
// Hiển thị đúng thứ tự backend trả, không sắp xếp lại. FUZZY_MATCH có kết quả ->
// "Có phải bạn muốn tìm…?"; NEARBY (không khớp tên) -> "Khách sạn gần tâm bản đồ" kèm
// khoảng cách; danh sách rỗng -> "Không tìm thấy khách sạn".
export default function HotelNameSearch({
    value,
    onChange,
    provinceId,
    wardId,
    onSelect,
    mapView = null,
    searchState,
    boxClassName,
    inputClassName,
    clearClassName,
}: HotelNameSearchProps) {
    const { t } = useLanguage();
    const listId = useId();
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);

    // Gọi API khi bảng gợi ý mở, HOẶC khi ô tên đang có chữ — đổi tỉnh/xã trên dropdown
    // (lúc đó ô tên mất focus) vẫn gọi lại ngay, mở lại ô là thấy kết quả theo khu vực mới.
    const ownSearch = useHotelSearch(
        { name: value, provinceId, wardId, mapView },
        !searchState && (open || value.trim() !== "")
    );
    const { result, loading, error } = searchState ?? ownSearch;
    const items = result?.items ?? [];

    // Kết quả đổi -> bỏ dòng đang chọn bằng phím mũi tên (chỉnh ngay lúc render).
    const [lastResult, setLastResult] = useState(result);
    if (result !== lastResult) {
        setLastResult(result);
        setActiveIndex(-1);
    }

    const showPanel = open && (loading || error || result !== null);

    const choose = (item: HotelSearchItem) => {
        setOpen(false);
        onSelect(item);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === "Escape") {
            setOpen(false);
            return;
        }
        if (!open) setOpen(true);
        if (!items.length) return;
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIndex((i) => (i + 1) % items.length);
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIndex((i) => (i <= 0 ? items.length - 1 : i - 1));
        } else if (e.key === "Enter" && activeIndex >= 0) {
            e.preventDefault();
            choose(items[activeIndex]);
        }
    };

    return (
        <div className={`${boxClassName} ${styles.anchor}`}>
            <MagnifyingGlassIcon size={15} />
            <input
                type="text"
                role="combobox"
                aria-expanded={showPanel}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
                autoComplete="off"
                className={inputClassName}
                placeholder={t("map.searchByNamePlaceholder")}
                aria-label={t("map.searchByNameLabel")}
                value={value}
                onChange={(e) => {
                    onChange(e.target.value);
                    setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onBlur={() => setOpen(false)}
                onKeyDown={handleKeyDown}
            />
            {loading && open && <CircleNotchIcon size={14} weight="bold" className={styles.spin} />}
            {value && (
                <button
                    type="button"
                    className={clearClassName}
                    onClick={() => onChange("")}
                    aria-label={t("hotels.clearSearchText")}
                >
                    <XCircleIcon size={15} weight="fill" />
                </button>
            )}

            {showPanel && (
                // preventDefault ở mousedown giữ focus trong ô nhập -> click chọn kịp chạy trước onBlur.
                <div className={styles.panel} onMouseDown={(e) => e.preventDefault()}>
                    {error ? (
                        <p className={styles.status}>{t("hotelSearch.error")}</p>
                    ) : !result ? (
                        <p className={styles.status}>{t("hotelSearch.loading")}</p>
                    ) : items.length === 0 ? (
                        <p className={styles.status}>{t("hotelSearch.noResults")}</p>
                    ) : (
                        <>
                            {result.matchType === "FUZZY_MATCH" && (
                                <p className={styles.hint}>{t("hotelSearch.didYouMean")}</p>
                            )}
                            {result.matchType === "NEARBY" && (
                                <p className={styles.hint}>{t("hotelSearch.nearbyHint")}</p>
                            )}
                            <ul id={listId} role="listbox" className={styles.list}>
                                {items.map((item, index) => (
                                    <li
                                        key={item.hotelId}
                                        id={`${listId}-${index}`}
                                        role="option"
                                        aria-selected={index === activeIndex}
                                        className={index === activeIndex ? styles.optionActive : styles.option}
                                        onMouseEnter={() => setActiveIndex(index)}
                                        onClick={() => choose(item)}
                                    >
                                        <span className={styles.optionName}>
                                            {item.name}
                                            {item.distanceKm != null && (
                                                <span className={styles.optionDistance}>
                                                    {t("hotelSearch.distanceKm", { km: item.distanceKm.toFixed(1) })}
                                                </span>
                                            )}
                                        </span>
                                        <span className={styles.optionAddress}>
                                            <MapPinIcon size={12} />
                                            {item.address || [item.wardName, item.provinceName].filter(Boolean).join(", ")}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                            {result.hasNext && <p className={styles.hint}>{t("hotelSearch.moreResults")}</p>}
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
