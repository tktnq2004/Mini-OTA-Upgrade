import { afterEach, describe, expect, it, vi } from "vitest";
import { buildHotelSearchRequest, isEmptyHotelSearch, searchHotels } from "./search";

const NULL_BODY = {
  name: null,
  provinceId: null,
  wardId: null,
  north: null,
  south: null,
  east: null,
  west: null,
  centerLat: null,
  centerLon: null,
  page: null,
  size: null,
};

const HANOI_VIEW = { north: 21.05, south: 21.01, east: 105.87, west: 105.83, centerLat: 21.0331, centerLon: 105.8543 };

describe("buildHotelSearchRequest", () => {
  it("always sends all 11 fields, null when missing", () => {
    expect(buildHotelSearchRequest({ name: "Spa" })).toEqual({ ...NULL_BODY, name: "Spa" });
    expect(Object.keys(buildHotelSearchRequest({}))).toHaveLength(11);
  });

  it("trims and collapses the name, blank -> null; keeps id strings", () => {
    expect(buildHotelSearchRequest({ name: "  Sparrow   Pa ", provinceId: "01", wardId: "00004" })).toEqual({
      ...NULL_BODY,
      name: "Sparrow Pa",
      provinceId: "01",
      wardId: "00004",
    });
    expect(buildHotelSearchRequest({ name: "   ", provinceId: " " })).toEqual(NULL_BODY);
  });

  it("sends the map view with centerLat/centerLon not swapped", () => {
    expect(buildHotelSearchRequest({ name: "xyz", mapView: HANOI_VIEW })).toEqual({
      ...NULL_BODY,
      name: "xyz",
      ...HANOI_VIEW,
    });
  });

  it("drops an invalid box (south >= north) or a half center", () => {
    const req = buildHotelSearchRequest({ mapView: { ...HANOI_VIEW, south: 22, centerLon: NaN } });
    expect([req.north, req.south, req.east, req.west, req.centerLat, req.centerLon]).toEqual([
      null, null, null, null, null, null,
    ]);
  });

  it("detects an empty search", () => {
    expect(isEmptyHotelSearch(buildHotelSearchRequest({}))).toBe(true);
    expect(isEmptyHotelSearch(buildHotelSearchRequest({ provinceId: "01" }))).toBe(false);
    expect(isEmptyHotelSearch(buildHotelSearchRequest({ mapView: HANOI_VIEW }))).toBe(false);
  });
});

describe("searchHotels", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("POSTs the full body to the proxy and unwraps the envelope", async () => {
    const data = { matchType: "NEARBY", items: [{ hotelId: 1, distanceKm: 0 }], page: 0, size: 20, hasNext: false };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data, error: null, message: "Call Api success", statuscode: 200 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const body = buildHotelSearchRequest({ name: "xyz", mapView: HANOI_VIEW });
    const result = await searchHotels(body);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/hotel-search",
      expect.objectContaining({ method: "POST", body: JSON.stringify(body) })
    );
    expect(result.matchType).toBe("NEARBY");
    expect(result.items).toHaveLength(1);
  });
});
