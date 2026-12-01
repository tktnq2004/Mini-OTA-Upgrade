# HotelDevController (dev profile only)

Base path: `/api/v1/dev`
Source: [HotelDevController.java](../../src/main/java/com/Mini_OTA/rebuild/controller/dev/HotelDevController.java)

> These endpoints exist **only when the backend runs with `spring.profiles.active=dev`**.
> In any other profile they return `404`. All of them are **Public** (no `Authorization` header).

| Method | Path | Purpose |
|---|---|---|
| `POST` (or `QUERY`) | `/api/v1/dev/hotels/search` | **Hotel search-as-you-type (Elasticsearch)** |
| `POST` | `/api/v1/dev/hotels/seed` | One click: 100 real hotels + rooms, each with its own owner user |
| `POST` | `/api/v1/dev/hotels/reindex` | Copy every MySQL hotel into Elasticsearch |
| `POST` | `/api/v1/dev/hotel` | Create one hotel |
| `POST` | `/api/v1/dev/hotels` | Create many hotels |
| `PUT` | `/api/v1/dev/hotel` | Update a hotel (no ownership check) |
| `DELETE` | `/api/v1/dev/hotel/{id}` | Delete a hotel (no ownership check) |

Create, update and delete keep Elasticsearch in sync automatically (shortly after the request returns).

---

## `POST /api/v1/dev/hotels/search`

Search hotels by name while the user types, inside the Province / City and Ward / Commune
selected in the search bar. Backed by Elasticsearch.

- **Auth:** Public
- **Method:** use **`POST`** from the browser. `QUERY` is also accepted (Postman / curl), but the
  CORS config does not allow `QUERY` yet, so a browser preflight from the frontend would fail.
- **Headers:** `Content-Type: application/json`

### Request body

All fields are optional. Blank or missing = not applied.

```json
{
  "name": "Spa",
  "provinceId": "01",
  "wardId": "00004"
}
```

| Field | Type | UI source | Meaning |
|---|---|---|---|
| `name` | string | "Search by hotel name…" input | Text the user typed. Case-insensitive. Blank → browse mode. |
| `provinceId` | string | Province / City dropdown | Province code (e.g. `"01"` Hà Nội, `"79"` Hồ Chí Minh). Omit for all provinces. |
| `wardId` | string | Ward / Commune dropdown | Ward code (e.g. `"00004"`). Omit when "All areas" is selected. |

Ids are **strings** (Vietnamese administrative codes with leading zeros), the same values
returned by `GET /api/v1/provinces` and `GET /api/v1/wards/provinces/{id}`. Send them exactly as received.

There is **no paging input**: the endpoint always returns the first 20 results.

### Response

Wrapped in the standard envelope:

```json
{
  "data": {
    "matchType": "NAME_MATCH",
    "items": [
      {
        "id": "46",
        "hotelId": 46,
        "name": "Sparrow Passage Boutique",
        "nameFirstWord": "Sparrow",
        "address": "36 Cầu Gỗ, Ba Đình, Hà Nội",
        "wardId": "00004",
        "wardName": "Ba Đình",
        "provinceId": "01",
        "provinceName": "Hà Nội",
        "location": { "lat": 21.0326, "lon": 105.8529 }
      }
    ],
    "page": 0,
    "size": 20,
    "hasNext": false
  },
  "error": null,
  "message": "Call Api success",
  "statuscode": 200
}
```

| Field | Type | Meaning |
|---|---|---|
| `matchType` | `"NAME_MATCH" \| "FUZZY_MATCH" \| "BROWSE"` | How the results were found (see below). |
| `items` | `HotelSearchItem[]` | Up to 20 hotels, already in display order. **Do not re-sort.** |
| `page` | number | Always `0`. |
| `size` | number | Always `20`. |
| `hasNext` | boolean | `true` when more than 20 hotels match. Hint the user to type more or narrow the area. |

`items[]`:

| Field | Type | Notes |
|---|---|---|
| `id` | string | Hotel id as a string. Use `hotelId` for numeric use / routing to `/hotels/{id}`. |
| `hotelId` | number | Same hotel id as a number. |
| `name` | string | Display name. |
| `nameFirstWord` | string | Internal (used for typo matching). Ignore in the UI. |
| `address` | string | Full address. |
| `wardId`, `wardName` | string | Ward. |
| `provinceId`, `provinceName` | string | Province. |
| `location` | `{ lat: number, lon: number }` \| null | Map pin. May be `null` if the hotel has no coordinates. |

### `matchType` and how to show it

| `matchType` | When | Suggested UI |
|---|---|---|
| `NAME_MATCH` | A word in the hotel name **starts with** the typed text. | Show results normally. |
| `FUZZY_MATCH` | No name match, so the backend looked for **typos** in the first word of the name. | If `items` is not empty: show a hint like *"Did you mean…?"* above the list. If `items` is empty: show *"No hotels found"*. |
| `BROWSE` | `name` was blank. | All hotels in the selected area, sorted A→Z. |

`FUZZY_MATCH` with an empty `items` list means **nothing matched at all**, neither by name nor by
typo, inside the selected province/ward. It is not an error.

### Matching rules (what the user will see)

- Matches the **beginning of any word** in the name, ignoring case:
  `"I"`, `"Ind"`, `"indigo"` → *Indigo Sparrow Inn*; `"Spa"` → every hotel with a word starting with "spa".
- Does **not** match the middle of a word: `"digo"` will not find *Indigo*.
- Multi-word input keeps word order: `"Sparrow Pa"` → *Sparrow Passage Boutique*.
- Order of `NAME_MATCH` results:
  1. exact full name (`"Indigo Sparrow Inn"`)
  2. name starts with the input (`"Spa"` → *Sparrow Passage Boutique*)
  3. a later word starts with the input (*Indigo Sparrow Inn*, *Lakeside Sparrow Hotel*)

  Ties are sorted by name A→Z, then id, so the order is stable between keystrokes.
- Typos (only when there is no name match): compared against the **first word** of the name,
  1–2 wrong letters depending on length. `"Indgo"` → *Indigo Sparrow Inn*.
- Accents are **not** ignored: `"Ha Noi"` does not match `"Hà Nội"`.
- Province / ward filters apply to every `matchType`.

### Frontend integration

- Call on every keystroke with a **debounce of ~250 ms**, and cancel the previous request
  (`AbortController`) so a slow old response never overwrites a newer one.
- Re-run the search when the Province or Ward dropdown changes.
- When the Province changes, clear `wardId`.
- Blank input + an area selected = list the area (`BROWSE`). You may skip the call while both input and dropdowns are empty.

```ts
type MatchType = "NAME_MATCH" | "FUZZY_MATCH" | "BROWSE";

interface HotelSearchRequest {
  name?: string;
  provinceId?: string;
  wardId?: string;
}

interface HotelSearchItem {
  id: string;
  hotelId: number;
  name: string;
  nameFirstWord: string;
  address: string;
  wardId: string;
  wardName: string;
  provinceId: string;
  provinceName: string;
  location: { lat: number; lon: number } | null;
}

interface HotelSearchResult {
  matchType: MatchType;
  items: HotelSearchItem[];
  page: number;
  size: number;
  hasNext: boolean;
}

interface ApiEnvelope<T> {
  data: T;
  error: unknown;
  message: string;
  statuscode: number;
}

export async function searchHotels(
  req: HotelSearchRequest,
  signal?: AbortSignal
): Promise<HotelSearchResult> {
  const res = await fetch("http://localhost:8080/api/v1/dev/hotels/search", {
    method: "POST", // not QUERY: CORS does not allow it yet
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
    signal,
  });
  const json: ApiEnvelope<HotelSearchResult> = await res.json();
  if (!res.ok) throw new Error(json.message);
  return json.data;
}
```

### Errors

| Status | When |
|---|---|
| `404` | Backend not running with the `dev` profile. |
| `500` | Elasticsearch is down, or the `hotels` index has an old mapping (backend must rebuild it, see below). |

### Examples

| Body | Result |
|---|---|
| `{ "name": "Spa" }` | `NAME_MATCH`: Sparrow Passage Boutique → Indigo Sparrow Inn → Lakeside Sparrow Hotel |
| `{ "name": "Sparrow Pa" }` | `NAME_MATCH`: Sparrow Passage Boutique |
| `{ "name": "Indgo" }` | `FUZZY_MATCH`: Indigo Sparrow Inn |
| `{ "name": "digo" }` | `FUZZY_MATCH`, `items: []` |
| `{ "provinceId": "01", "wardId": "00004" }` | `BROWSE`: every hotel in Ba Đình, A→Z |
| `{ "name": "Spa", "provinceId": "79" }` | Only matching hotels in Hồ Chí Minh (empty if none) |

---

## `POST /api/v1/dev/hotels/seed`

One-click seed, hard-coded data, **no request body**. Creates the 100 real hotels from
`src/main/resources/seed/hotels-rooms.json` (`hotels` array) with all their rooms (1,300 in
total, with room type, amenities, views and price) and one fake owner per hotel.

- **Auth:** Public
- **Body:** none
- **Owner of hotel N** (N = 1..100, the hotel's position in the JSON):
  - email `seed.owner{N}@miniota.local`, password `123456`
  - role `ROLE_OWNER`, linked to that hotel (`User.hotel`), full name `Owner of <hotel name>`
- **Hotel:** `averagePrice` = average of its room prices. Indexed into Elasticsearch after commit.
- **Re-running is safe:** a hotel whose owner email already exists is skipped.
- Needs the reference data (provinces, wards, room types, amenities, views) that the backend seeds on startup.
- **Response:** `201 Created`, `data`:
  ```json
  {
    "createdHotels": 100,
    "createdRooms": 1300,
    "skippedExisting": 0,
    "skippedNoWard": 0,
    "ownerEmailPattern": "seed.owner{N}@miniota.local",
    "ownerPassword": "123456"
  }
  ```
  On a second call: `createdHotels: 0`, `skippedExisting: 100`.

---

## `POST /api/v1/dev/hotels/reindex`

Copies every hotel from MySQL into the Elasticsearch `hotels` index (500 at a time).
Does not delete the index; re-running it is safe.

- **Auth:** Public
- **Body:** none
- **Response** — `data`: number of hotels indexed, e.g. `113`.

Rebuilding the index after a mapping change (backend only):
1. Stop the backend.
2. `DELETE localhost:9200/hotels` on Elasticsearch.
3. Start the backend (the index is recreated with the new mapping).
4. `POST /api/v1/dev/hotels/reindex`.

---

## `POST /api/v1/dev/hotel`

- **Auth:** Public
- **Body:** same as [`POST /api/v1/hotels`](HotelController.md#post-apiv1hotels), no validation:
  ```json
  {
    "name": "Indigo Sparrow Inn",
    "address": "57 Cầu Gỗ",
    "image": "https://cdn.example.com/hotels/indigo.jpg",
    "latitude": "21.0326",
    "longitude": "105.8525",
    "wardId": "00004"
  }
  ```
  The ward and province names are appended to `address`. The hotel is created **without an owner**.
- **Response:** `201 Created`, `data`: the created `Hotel`.

## `POST /api/v1/dev/hotels`

- **Auth:** Public
- **Body:** an array of the same objects as `POST /api/v1/dev/hotel`.
- **Response:** `201 Created`, `data`: the created `Hotel[]`.

## `PUT /api/v1/dev/hotel`

- **Auth:** Public (no owner / permission check)
- **Body:** same as [`PUT /api/v1/hotels`](HotelController.md#put-apiv1hotels):
  ```json
  {
    "id": 47,
    "name": "Indigo Sparrow Inn",
    "address": "57 Cầu Gỗ, Ba Đình, Hà Nội",
    "image": "https://cdn.example.com/hotels/indigo.jpg",
    "latitude": "21.0326",
    "longitude": "105.8525",
    "wardId": "00004"
  }
  ```
- **Response** — `data`: the updated `Hotel`. `404` if the hotel or ward does not exist.

## `DELETE /api/v1/dev/hotel/{id}`

- **Auth:** Public (no owner / permission check)
- **Path param:** `id` (Long)
- **Also deletes** the images of the hotel and of all its rooms, like
  [`DELETE /api/v1/hotels/{id}`](HotelController.md#delete-apiv1hotelsid).
- **Response:** `200`, no body. `404` if the hotel does not exist.
