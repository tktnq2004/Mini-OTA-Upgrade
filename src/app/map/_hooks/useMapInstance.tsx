"use client";

import { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import { Map as MapLibreMap, type FilterSpecification, type GeoJSONSource, type MapLibreEvent, type Popup } from "maplibre-gl";
import { createRoot, type Root } from "react-dom/client";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Feature, FeatureCollection, Point } from "geojson";
import type { Hotel } from "@/lib/hotels/types";
import { getProvinceById } from "@/data/locations.data";
import type { BoundsBox } from "@/lib/geo";
import type { MapView } from "@/lib/hotels/search";
import { formatCompactVnd } from "@/lib/format";
import HotelPopupCard from "../_components/HotelPopupCard";
import { ensureHotelMarkerIcons, hotelMarkerIconId } from "../_components/HotelMarkerBadge";
import { computePopupOffset, pickPopupAnchor } from "../_components/popupAnchor";
import { spiderfyFeatures } from "../_components/spiderfy";
import { MAPTILER_STYLE_URL, PROVINCE_ZOOM, VIETNAM_CENTER, VIETNAM_ZOOM } from "../_lib/mapConstants";

// Marker là 1 GeoJSON source + đúng 1 style layer "symbol", vẽ bằng các ảnh
// pill+đuôi+chữ đã dính liền thành 1 khối (xem _components/HotelMarkerBadge —
// lý do bake chữ vào ảnh thay vì dùng text-field của MapLibre được giải
// thích ở đó: icon và text của 1 symbol layer được vẽ ở 2 pass GPU riêng
// biệt, khiến chữ marker A có thể trồi lên icon marker B dù icon-vs-icon đã
// đè đúng thứ tự).
//
// Không dùng maplibregl.Marker DOM — bấm vào mở popup neo cạnh marker
// (maplibregl.Popup, giống bản gốc).
//
// Gom khi thu nhỏ bằng chính cơ chế va chạm (collision) của MapLibre, kiểu
// Airbnb — KHÔNG dùng cluster bong bóng số (đã thử và bỏ theo yêu cầu):
//  - Lớp marker giá đặt icon-allow-overlap: false -> marker nào đè lên marker
//    đã đặt trước thì MapLibre tự không vẽ. Thứ tự ưu tiên theo
//    symbol-sort-key (giá thấp đặt trước; hotel chưa có giá đặt sau cùng).
//  - Lớp chấm (DOT_LAYER) vẽ MỌI hotel; chấm của hotel đang hiện marker giá
//    được ẩn qua feature-state "placed" (xem syncDots), nên chỉ những hotel bị
//    né mới còn chấm.
//  - Chỉ né khi thu nhỏ XA HƠN mức mặc định (DEFAULT_ZOOM — mức bản đồ mở ra
//    theo tỉnh). Từ mức mặc định trở vào gần thì cho đè, hiện đủ mọi marker
//    (zoom ≥ SPIDERFY_MIN_ZOOM còn tách vòng các marker sát nhau).
//  - Đang né mà bấm 1 marker/chấm "đại diện" -> bay về mức mặc định, marker
//    đó ở giữa màn hình: cả cụm quanh nó hiện ra đầy đủ, không mất hotel nào.
//    Bay xong tự mở popup của hotel vừa bấm. Từ mức mặc định trở vào, bấm
//    marker mở popup ngay.
const SOURCE_ID = "hotels";
const BUTTON_LAYER_ID = "hotels-button";
const DOT_LAYER_ID = "hotels-dot";
// Hotel chưa có giá xếp sau mọi hotel có giá khi tranh chỗ.
const NO_PRICE_SORT_KEY = Number.MAX_SAFE_INTEGER;
// Bấm trúng chấm nhỏ khó trên cảm ứng — nới vùng bấm ra mỗi phía bấy nhiêu px.
const DOT_HIT_PX = 8;

// Mức zoom mặc định khi mở bản đồ theo tỉnh — ranh giới giữa "hiện đủ" và "né chồng".
const DEFAULT_ZOOM = PROVINCE_ZOOM;
// flyTo dừng ở số thực có thể lệch vài phần nghìn — nới chút để đúng mức mặc định
// vẫn tính là "hiện đủ".
const ZOOM_EPSILON = 0.05;
const FLY_TO_DEFAULT_MS = 900;

// Từ mức mặc định trở vào gần: cho đè để hiện đủ; xa hơn: để MapLibre né chồng.
const allowOverlapAt = (zoom: number) => zoom >= DEFAULT_ZOOM - ZOOM_EPSILON;

// Đang né chồng (thu nhỏ): nhãn "Xem" của hotel chưa có giá không cho khách thông tin
// gì mà lại chiếm chỗ của nhãn giá -> chỉ hotel có giá được làm marker đại diện, hotel
// chưa có giá chỉ còn chấm (vẫn bấm được). Từ mức mặc định trở vào: hiện đủ.
const pillFilterAt = (overlap: boolean): FilterSpecification | null =>
    overlap ? null : ["==", ["get", "hasPrice"], true];

function hotelLabel(hotel: Hotel, noPriceLabel: string): string {
    return hotel.averagePrice != null ? formatCompactVnd(hotel.averagePrice) : noPriceLabel;
}

interface HotelMarkerProperties {
    id: number;
    iconId: string;
    // symbol-sort-key: nhỏ hơn = được đặt trước khi các marker tranh chỗ.
    priority: number;
    // Khi đang né chồng, hotel chưa có giá chỉ hiện chấm (xem pillFilterAt).
    hasPrice: boolean;
}

// Toạ độ THẬT của từng hotel — chưa tách marker chồng nhau (xem
// buildMarkerFeatureCollection, nơi áp dụng spiderfy dựa trên map hiện tại).
function hotelsToFeatures(hotels: Hotel[], noPriceLabel: string): Feature<Point, HotelMarkerProperties>[] {
    return hotels.map((hotel) => ({
        type: "Feature",
        id: hotel.id,
        geometry: { type: "Point", coordinates: [Number(hotel.longitude), Number(hotel.latitude)] },
        properties: {
            id: hotel.id,
            iconId: hotelMarkerIconId(hotelLabel(hotel, noPriceLabel)),
            priority: hotel.averagePrice ?? NO_PRICE_SORT_KEY,
            hasPrice: hotel.averagePrice != null,
        },
    }));
}

// Toạ độ hiển thị thật sự trên bản đồ: tách nhẹ các marker chồng nhau (xem
// spiderfyFeatures) khi đã zoom đủ gần. Phải nhận `map` vì spiderfy cần biết
// zoom/kích thước màn hình hiện tại để tính khoảng cách pixel giữa các
// marker.
function buildMarkerFeatureCollection(
    map: MapLibreMap,
    hotels: Hotel[],
    noPriceLabel: string,
): FeatureCollection<Point, HotelMarkerProperties> {
    return {
        type: "FeatureCollection",
        features: spiderfyFeatures(map, hotelsToFeatures(hotels, noPriceLabel)),
    };
}

// Chỉ dùng nội bộ để dọn dẹp popup/React root đang mở khi mở popup khác hoặc
// unmount — không nơi nào khác cần type này.
interface OpenPopup {
    popup: Popup;
    root: Root;
}

function disposeOpenPopup(open: OpenPopup | null) {
    if (!open) return;
    open.popup.remove();
    setTimeout(() => open.root.unmount(), 0);
}

interface UseMapInstanceOptions {
    initialProvinceId: string | null;
    hotels: Hotel[];
    language: string;
    bookLabel: string;
    // Chữ hiện trên nút của hotel CHƯA có averagePrice (vd. "Xem"/"View") —
    // truyền vào thay vì hardcode để còn đổi theo ngôn ngữ đang chọn.
    noPriceLabel: string;
    onBookHotel: (hotelId: number) => void;
    onViewportChange: (bounds: BoundsBox) => void;
    // Khung nhìn + tâm bản đồ hiện tại, báo sau MỌI lần di chuyển và 1 lần khi bản đồ tải
    // xong. byUser = người dùng tự kéo/zoom (false: flyTo từ code hoặc lúc tải).
    onMapViewChange?: (view: MapView, byUser: boolean) => void;
    // Toạ độ Y (viewport, px) của mép dưới lớp overlay (thanh tìm kiếm) —
    // dùng để popup marker biết vùng nào đang bị che mà tránh mở lên đó, xem
    // _components/popupAnchor.ts. Không truyền thì coi như không có gì che.
    getOverlayBottomPx?: () => number;
}

// Quản lý toàn bộ vòng đời của instance MapLibre: khởi tạo bản đồ một lần,
// cập nhật lại nguồn dữ liệu marker mỗi khi danh sách khách sạn đổi (chỉ
// setData, không xoá/vẽ lại layer), và dọn dẹp lúc unmount. Trả về `flyTo`
// để component cha điều khiển camera (chọn tỉnh, tìm quanh đây) mà không cần
// lộ trực tiếp instance bản đồ ra ngoài.
export function useMapInstance({
    initialProvinceId,
    hotels,
    language,
    bookLabel,
    noPriceLabel,
    onBookHotel,
    onViewportChange,
    onMapViewChange,
    getOverlayBottomPx,
}: UseMapInstanceOptions) {
    const mapContainerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<MapLibreMap | null>(null);
    const openPopupRef = useRef<OpenPopup | null>(null);
    // Số thứ tự lần "bay về mức mặc định" mới nhất — popup chỉ mở cho lần bay
    // này, lần bấm cũ bị chen ngang thì bỏ qua.
    const flightRef = useRef(0);
    // Feature ĐANG hiển thị thật trên bản đồ (toạ độ đã qua spiderfy) — dùng
    // để openPopupFor biết vị trí pixel của các marker KHÁC, tránh chọn
    // hướng mở popup đè lên chúng (xem pickPopupAnchor).
    const lastFeaturesRef = useRef<Feature<Point, HotelMarkerProperties>[]>([]);

    const onViewportChangeRef = useRef(onViewportChange);
    const onMapViewChangeRef = useRef(onMapViewChange);
    const onBookHotelRef = useRef(onBookHotel);
    const hotelsRef = useRef(hotels);
    const bookLabelRef = useRef(bookLabel);
    const noPriceLabelRef = useRef(noPriceLabel);
    const getOverlayBottomPxRef = useRef(getOverlayBottomPx);
    useEffect(() => {
        onViewportChangeRef.current = onViewportChange;
        onMapViewChangeRef.current = onMapViewChange;
        onBookHotelRef.current = onBookHotel;
        hotelsRef.current = hotels;
        bookLabelRef.current = bookLabel;
        noPriceLabelRef.current = noPriceLabel;
        getOverlayBottomPxRef.current = getOverlayBottomPx;
    });

    // Build feature collection (đã spiderfy) + ghi lại vào lastFeaturesRef —
    // dùng chung cho mọi chỗ cần setData để openPopupFor luôn có đúng vị trí
    // marker MỚI NHẤT đang hiển thị, không bị lệch với data cũ.
    const computeMarkerData = (map: MapLibreMap, hotelsList: Hotel[], noPriceLabelValue: string) => {
        const collection = buildMarkerFeatureCollection(map, hotelsList, noPriceLabelValue);
        lastFeaturesRef.current = collection.features;
        return collection;
    };

    const openPopupFor = (hotel: Hotel, coordinates: [number, number]) => {
        const map = mapRef.current;
        if (!map) return;
        disposeOpenPopup(openPopupRef.current);

        const popupNode = document.createElement("div");
        const root = createRoot(popupNode);
        root.render(
            <HotelPopupCard hotel={hotel} onBook={() => onBookHotelRef.current(hotel.id)} bookLabel={bookLabelRef.current} />
        );

        const containerRect = map.getContainer().getBoundingClientRect();
        const overlayBottom = getOverlayBottomPxRef.current?.() ?? containerRect.top;
        const topInsetPx = Math.max(0, overlayBottom - containerRect.top);
        const point = map.project(coordinates);
        const otherPoints = lastFeaturesRef.current
            .filter((feature) => feature.properties.id !== hotel.id)
            .map((feature) => map.project(feature.geometry.coordinates as [number, number]));
        const anchor = pickPopupAnchor(
            point,
            { width: containerRect.width, height: containerRect.height, topInsetPx },
            otherPoints
        );
        const offset = computePopupOffset(anchor, point, topInsetPx);

        const popup = new maplibregl.Popup({ anchor, offset, maxWidth: "260px" })
            .setLngLat(coordinates)
            .setDOMContent(popupNode)
            .addTo(map);
        popup.on("close", () => {
            if (openPopupRef.current?.popup === popup) openPopupRef.current = null;
        });

        openPopupRef.current = { popup, root };
    };

    // Khởi tạo bản đồ một lần
    useEffect(() => {
        if (!mapContainerRef.current) return;

        const initialProvince = getProvinceById(initialProvinceId);
        const map = new maplibregl.Map({
            container: mapContainerRef.current,
            style: MAPTILER_STYLE_URL,
            center: initialProvince ? [initialProvince.lng, initialProvince.lat] : VIETNAM_CENTER,
            zoom: initialProvince ? PROVINCE_ZOOM : VIETNAM_ZOOM,
        });

        map.addControl(new maplibregl.NavigationControl(), "bottom-right");
        map.addControl(new maplibregl.ScaleControl(), "bottom-left");

        map.on("load", () => {
            ensureHotelMarkerIcons(
                map,
                hotelsRef.current.map((h) => hotelLabel(h, noPriceLabelRef.current)),
            );

            map.addSource(SOURCE_ID, {
                type: "geojson",
                data: computeMarkerData(map, hotelsRef.current, noPriceLabelRef.current),
            });

            // Chấm của MỌI hotel, nằm dưới marker giá. Màu cố định (bản đồ
            // luôn sáng, không đổi theo theme trang) — cùng xanh ghim của web.
            map.addLayer({
                id: DOT_LAYER_ID,
                type: "circle",
                source: SOURCE_ID,
                paint: {
                    "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 3.5, 14, 5],
                    "circle-color": "#2563eb",
                    "circle-stroke-color": "#ffffff",
                    "circle-stroke-width": 1.5,
                    // Hotel đang hiện marker giá thì ẩn chấm (syncDots ghi state).
                    "circle-opacity": ["case", ["boolean", ["feature-state", "placed"], false], 0, 1],
                    "circle-stroke-opacity": ["case", ["boolean", ["feature-state", "placed"], false], 0, 1],
                    "circle-opacity-transition": { duration: 150 },
                    "circle-stroke-opacity-transition": { duration: 150 },
                },
            });

            const overlap = allowOverlapAt(map.getZoom());
            map.addLayer({
                id: BUTTON_LAYER_ID,
                type: "symbol",
                source: SOURCE_ID,
                layout: {
                    // Mỗi feature tự chọn đúng ảnh (pill+chữ đã dính liền)
                    // khớp nhãn giá của nó — xem ensureHotelMarkerIcons.
                    "icon-image": ["get", "iconId"],
                    // Đuôi nhọn (đáy ảnh) chạm đúng toạ độ hotel.
                    "icon-anchor": "bottom",
                    // Zoom xa: né chồng (marker đè lên marker đã đặt thì ẩn,
                    // còn lại chấm). Zoom gần: đã spiderfy, cho hiện đủ.
                    "icon-allow-overlap": overlap,
                    "icon-ignore-placement": overlap,
                    "icon-padding": 3,
                    "symbol-sort-key": ["get", "priority"],
                },
                // MapLibre từ chối key "filter" mang giá trị undefined — không lọc
                // thì bỏ hẳn key.
                ...(overlap ? {} : { filter: pillFilterAt(overlap) as FilterSpecification }),
            });

            // Một handler cho cả 2 lớp: ưu tiên marker giá, không trúng mới
            // xét chấm (chấm ẩn dưới marker giá vẫn bắt được click nếu nghe
            // riêng từng lớp -> mở nhầm hotel khác).
            map.on("click", (e) => {
                const pill = map.queryRenderedFeatures(e.point, { layers: [BUTTON_LAYER_ID] })[0];
                const box: [[number, number], [number, number]] = [
                    [e.point.x - DOT_HIT_PX, e.point.y - DOT_HIT_PX],
                    [e.point.x + DOT_HIT_PX, e.point.y + DOT_HIT_PX],
                ];
                const dot = pill
                    ? undefined
                    : map
                          .queryRenderedFeatures(box, { layers: [DOT_LAYER_ID] })
                          .find((f) => !map.getFeatureState({ source: SOURCE_ID, id: f.id }).placed);
                const feature = pill ?? dot;
                if (!feature || feature.geometry.type !== "Point") return;
                const hotelId = feature.properties?.id as number | undefined;
                const hotel = hotelsRef.current.find((h) => h.id === hotelId);
                if (!hotel) return;
                const coordinates = feature.geometry.coordinates as [number, number];
                // Đang né chồng: marker này chỉ "đại diện" cho cả cụm -> bay về mức
                // mặc định, đặt nó ở giữa để cụm bung ra đủ, bay xong mới mở popup
                // của đúng hotel vừa bấm.
                if (!allowOverlapAt(map.getZoom())) {
                    disposeOpenPopup(openPopupRef.current);
                    openPopupRef.current = null;
                    const flight = ++flightRef.current;
                    const handleArrive = (end: MapLibreEvent<MouseEvent | TouchEvent | WheelEvent | undefined>) => {
                        map.off("moveend", handleArrive);
                        // Người dùng kéo/zoom chen ngang (có originalEvent) hoặc đã bấm
                        // marker khác trong lúc bay -> bỏ, không mở popup cũ.
                        if (end.originalEvent || flight !== flightRef.current) return;
                        const latest = hotelsRef.current.find((h) => h.id === hotel.id);
                        if (latest) openPopupFor(latest, coordinates);
                    };
                    map.on("moveend", handleArrive);
                    map.flyTo({ center: coordinates, zoom: DEFAULT_ZOOM, duration: FLY_TO_DEFAULT_MS, essential: true });
                    return;
                }
                openPopupFor(hotel, coordinates);
            });
            for (const layer of [BUTTON_LAYER_ID, DOT_LAYER_ID]) {
                map.on("mouseenter", layer, () => {
                    map.getCanvas().style.cursor = "pointer";
                });
                map.on("mouseleave", layer, () => {
                    map.getCanvas().style.cursor = "";
                });
            }
        });

        // Sau mỗi lần MapLibre đặt xong nhãn (idle): hotel nào đang hiện marker
        // giá thì ẩn chấm của nó. queryRenderedFeatures trên lớp symbol chỉ trả
        // về những marker THỰC SỰ được vẽ (không gồm marker bị né). Chỉ ghi
        // state khi đổi — setFeatureState gây vẽ lại, ghi mù sẽ thành vòng lặp
        // idle -> vẽ -> idle.
        const placedState = new Map<number, boolean>();
        const syncDots = () => {
            if (!map.getLayer(BUTTON_LAYER_ID)) return;
            const placed = new Set(map.queryRenderedFeatures({ layers: [BUTTON_LAYER_ID] }).map((f) => f.id as number));
            for (const feature of lastFeaturesRef.current) {
                const id = feature.properties.id;
                const next = placed.has(id);
                if (placedState.get(id) === next) continue;
                placedState.set(id, next);
                map.setFeatureState({ source: SOURCE_ID, id }, { placed: next });
            }
        };
        map.on("idle", syncDots);

        // Chỉ chuyển sang lọc-theo-khung-nhìn khi CHÍNH người dùng kéo/zoom
        // (có originalEvent) — flyTo gọi từ code (chọn tỉnh, tìm quanh đây)
        // cũng bắn moveend nhưng không có originalEvent nên bỏ qua, tránh
        // việc tự ghi đè lại chế độ vừa chọn.
        const handleMoveEnd = (e: MapLibreEvent<MouseEvent | TouchEvent | WheelEvent | undefined>) => {
            if (!e.originalEvent) return;
            const b = map.getBounds();
            const viewBox = {
                west: b.getWest(),
                south: b.getSouth(),
                east: b.getEast(),
                north: b.getNorth(),
            };
            onViewportChangeRef.current(viewBox);
        };
        map.on("moveend", handleMoveEnd);

        // Mọi lần di chuyển (kể cả flyTo) + lúc tải xong: báo khung nhìn cho ô tìm theo tên.
        // MapLibre trả center dạng [lon, lat] -> centerLat = lat, centerLon = lng.
        const reportView = (e?: { originalEvent?: unknown }) => {
            const b = map.getBounds();
            const c = map.getCenter();
            onMapViewChangeRef.current?.({
                north: b.getNorth(),
                south: b.getSouth(),
                east: b.getEast(),
                west: b.getWest(),
                centerLat: c.lat,
                centerLon: c.lng,
            }, Boolean(e?.originalEvent));
        };
        map.on("moveend", reportView);
        map.once("load", () => reportView());

        // Khoảng cách PIXEL giữa 2 toạ độ cố định đổi theo zoom (không đổi
        // khi chỉ kéo/pan) — nên phải tính lại spiderfy mỗi khi zoom xong,
        // độc lập với việc danh sách hotel có đổi hay không.
        const handleZoomEnd = () => {
            const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
            source?.setData(computeMarkerData(map, hotelsRef.current, noPriceLabelRef.current));
            if (map.getLayer(BUTTON_LAYER_ID)) {
                const overlap = allowOverlapAt(map.getZoom());
                if (map.getLayoutProperty(BUTTON_LAYER_ID, "icon-allow-overlap") !== overlap) {
                    map.setLayoutProperty(BUTTON_LAYER_ID, "icon-allow-overlap", overlap);
                    map.setLayoutProperty(BUTTON_LAYER_ID, "icon-ignore-placement", overlap);
                    map.setFilter(BUTTON_LAYER_ID, pillFilterAt(overlap));
                }
            }
        };
        map.on("zoomend", handleZoomEnd);

        mapRef.current = map;

        return () => {
            map.off("moveend", handleMoveEnd);
            map.off("moveend", reportView);
            map.off("zoomend", handleZoomEnd);
            map.off("idle", syncDots);
            disposeOpenPopup(openPopupRef.current);
            openPopupRef.current = null;
            map.remove();
            mapRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Cập nhật lại nguồn dữ liệu marker mỗi khi danh sách khách sạn theo bộ
    // lọc (hoặc ngôn ngữ, đổi nhãn "Xem"/"View") đổi — đăng ký thêm ảnh cho
    // nhãn giá MỚI (nếu có) rồi mới setData (rẻ, không xoá/vẽ lại layer). Nếu
    // style bản đồ chưa load xong (source chưa tồn tại), bỏ qua — map.on
    // ("load") ở trên đã tự lấy đúng hotelsRef.current/noPriceLabelRef.current
    // mới nhất khi source được tạo lần đầu.
    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;
        ensureHotelMarkerIcons(map, hotels.map((h) => hotelLabel(h, noPriceLabel)));
        const source = map.getSource(SOURCE_ID) as GeoJSONSource | undefined;
        source?.setData(computeMarkerData(map, hotels, noPriceLabel));
    }, [hotels, language, noPriceLabel]);

    const flyTo = (center: [number, number], zoom: number) => {
        mapRef.current?.flyTo({ center, zoom, duration: 1000 });
    };

    // Bay tới đúng vị trí 1 khách sạn (chọn từ ô tìm theo tên / danh sách) rồi mở popup
    // của nó khi tới nơi. Người dùng kéo/zoom chen ngang hoặc chọn khách sạn khác trong
    // lúc bay -> không mở popup cũ (giống bấm marker).
    const focusHotel = (hotel: Hotel, zoom: number) => {
        const map = mapRef.current;
        const lng = Number(hotel.longitude);
        const lat = Number(hotel.latitude);
        if (!map || !Number.isFinite(lng) || !Number.isFinite(lat)) return;
        disposeOpenPopup(openPopupRef.current);
        openPopupRef.current = null;
        const flight = ++flightRef.current;
        const handleArrive = (end: MapLibreEvent<MouseEvent | TouchEvent | WheelEvent | undefined>) => {
            map.off("moveend", handleArrive);
            if (end.originalEvent || flight !== flightRef.current) return;
            // Vị trí marker đang hiển thị (có thể đã bị dời nhẹ khi né chồng) — không có
            // thì dùng toạ độ gốc.
            const shown = lastFeaturesRef.current.find((f) => f.properties.id === hotel.id);
            const coordinates = (shown?.geometry.coordinates as [number, number] | undefined) ?? [lng, lat];
            openPopupFor(hotelsRef.current.find((h) => h.id === hotel.id) ?? hotel, coordinates);
        };
        map.on("moveend", handleArrive);
        map.flyTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), zoom), duration: 1000 });
    };

    return { mapContainerRef, flyTo, focusHotel };
}
