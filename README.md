# Trạm OTA

> Hotel booking platform for Vietnam where guests walk through a hotel online before they pay: 360° tour, map search,
> multi-room booking, bank QR or card payment. Built by a team of two. This repo is the Next.js frontend; the Spring Boot
> API lives in [Mini-OTA](https://github.com/kyss18/Mini-OTA). Portfolio project, seeded data, still in development.

Trang đặt phòng khách sạn ở Việt Nam. Khách tìm theo địa điểm hoặc trên bản đồ, đi dạo trong khách sạn bằng tour
360°, rồi đặt và thanh toán mà không cần đăng ký tài khoản. Chủ khách sạn và admin có cổng quản lý riêng.

Đây là đồ án portfolio của nhóm 2 người, dữ liệu khách sạn là dữ liệu mẫu. Repo này là frontend; backend là
[Mini-OTA](https://github.com/kyss18/Mini-OTA) (Spring Boot, MySQL, Redis).

## Tính năng

**Khách đặt phòng**

- **Tour 360° kiểu Street View** (Three.js): bấm lên sàn để đi tới, bấm vào cửa để vào phòng. Khi đi, shader trượt
  ảnh panorama này sang ảnh kế tiếp theo camera và giữ nguyên hướng nhìn. Xem giá và đặt phòng ngay trong tour.
- **Tìm khách sạn** theo địa điểm hoặc trên bản đồ (MapLibre + MapTiler), so giá ngay trên bản đồ. Dữ liệu mẫu có 500
  khách sạn ở đủ 34 tỉnh thành.
- **Đặt nhiều phòng một lần:** tự áp giảm giá tốt nhất cho từng đêm, chặn ngày đã có người đặt.
- **Đặt phòng không cần tài khoản:** xác thực bằng mã OTP gửi qua email. Cũng đăng nhập được bằng mật khẩu hoặc Google.
- **Thanh toán** thẻ qua Stripe hoặc chuyển khoản QR qua SePay, có đếm ngược thời gian giữ phòng.
- Lịch sử đặt phòng, danh sách yêu thích, tiếng Việt / tiếng Anh, giao diện sáng / tối, dùng được trên điện thoại.

**Quản lý**

- **`/partner`** cho chủ và nhân viên khách sạn: hồ sơ khách sạn, loại phòng, phòng, ảnh, giảm giá, đơn đặt phòng.
  Menu và nút hiện theo quyền của từng tài khoản.
- **`/admin`** cho admin hệ thống: khách sạn, người dùng, vai trò và quyền, tiện nghi, hướng nhìn, giảm giá.
- **Editor tour 360°:** gắn lối đi, cửa và điểm thông tin lên ảnh; có hoàn tác, sơ đồ khách sạn, danh sách việc còn
  thiếu và chế độ xem như khách. Ảnh upload thẳng từ trình duyệt lên Cloudflare R2.

## Công nghệ

| Phần | Dùng |
|---|---|
| Giao diện | Next.js 16 (App Router), React 19, TypeScript, CSS Modules, Tailwind CSS 4 |
| 3D và bản đồ | Three.js, MapLibre GL |
| Thanh toán | Stripe, SePay |
| Kiểm thử, chất lượng | Vitest, ESLint |
| Chạy và đóng gói | Docker, Docker Compose |
| Backend (repo riêng) | Spring Boot 4, Spring Security (JWT), MySQL, Redis, Cloudflare R2 |

```
Trình duyệt ──> Next.js (trang + proxy /api/*) ──> Spring Boot API ──> MySQL, Redis
     └────────── upload ảnh bằng presigned URL ──────────> Cloudflare R2
```

## Chạy dự án

Cần Node.js 20 trở lên và backend Mini-OTA đang chạy ở cổng 8080.

> **Nhánh backend:** frontend này khớp với API của nhánh `tour-360-backend` trong Mini-OTA. Nhánh `main` của backend
> đã chuyển sang mô hình bán theo loại phòng, frontend chưa nối theo (xem [Trạng thái](#trạng-thái)).

Tạo file `.env` theo bảng [biến môi trường](#biến-môi-trường-env), rồi:

```bash
npm install
npm run dev        # http://localhost:3000
```

| Lệnh | Làm gì |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Build production / chạy bản build |
| `npm run lint` | ESLint |
| `npm test` | Unit test (Vitest) — chạy 1 lần |
| `npm run test:watch` | Unit test, chạy lại khi sửa file |

### Chạy cả hệ thống bằng Docker

`docker-compose.yml` dựng web, API, MySQL và Redis. Cần đặt repo `Mini-OTA` cạnh thư mục này, có file `.env` riêng
của nó (mẫu: `.env.example` ở nhánh `main` của Mini-OTA).

```bash
docker compose up -d --build              # http://localhost:3000
docker compose --profile tools up -d      # thêm Adminer ở http://localhost:8081
docker compose down                       # dừng, giữ dữ liệu
```

### Biến môi trường (`.env`)

| Biến | Bắt buộc | Ý nghĩa |
|---|---|---|
| `ADMIN_API_BASE_URL` | ✓ | Gốc API backend cho các proxy phía server, vd. `http://localhost:8080/api/v1` |
| `NEXT_PUBLIC_BACKEND_ORIGIN` | ✓ | Origin backend cho link đăng nhập Google (trình duyệt điều hướng thẳng) |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | ✓ | Khoá publishable Stripe (thanh toán thẻ) |
| `NEXT_PUBLIC_MAPTILER_KEY` | ✓ | Khoá MapTiler cho bản đồ |
| `NEXT_PUBLIC_SITE_URL` | | URL public của site (canonical, sitemap). Mặc định `http://localhost:3000` |
| `NEXT_PUBLIC_ALLOW_DOUBLE_SUBMIT` | | `true` = cho bấm gửi liên tiếp, CHỈ để test idempotency backend (đặt ở `.env.local`, không commit) |
| `MYSQL_ROOT_PASSWORD`, `MYSQL_USER`, `MYSQL_PASSWORD` | Docker | Tài khoản MySQL trong container, chỉ Docker Compose dùng |

## Tổ chức thư mục

Theo hướng dẫn [Project Structure](https://nextjs.org/docs/app/getting-started/project-structure)
của Next.js, kết hợp 2 cách: **code dùng chung ở `src/`**, **code riêng của 1 route nằm
ngay trong route đó** (trong các thư mục riêng tư bắt đầu bằng `_`).

```
src/
├─ app/                     Route (App Router) — mỗi thư mục có page.tsx là 1 trang
│  ├─ page.tsx              Trang chủ
│  ├─ _components/          Các section CHỈ trang chủ dùng
│  ├─ checkout/
│  │  ├─ page.tsx · CheckoutView.tsx · checkout.module.css
│  │  ├─ _components/       Component chỉ trang checkout dùng
│  │  ├─ _hooks/            Hook chỉ trang checkout dùng
│  │  └─ payment/           Route con /checkout/payment (cùng quy ước)
│  ├─ admin/(dashboard)/    Route group: các trang admin dùng chung layout có sidebar
│  ├─ admin/(editor)/       Route group: trang toàn màn hình (editor tour, xem panorama)
│  ├─ partner/              Cổng quản lý của chủ / nhân viên khách sạn
│  └─ api/                  Route handler — proxy tới backend (public / account / admin)
├─ components/              Component dùng ở TỪ 2 TRANG TRỞ LÊN (header, date picker...)
├─ hooks/                   Hook dùng chung
├─ lib/                     Logic không phải component, chia theo nghiệp vụ
│  ├─ api/                  Nói chuyện với backend: kiểu dùng chung, bóc envelope, client công khai
│  ├─ admin/ auth/ booking/ hotels/ media/ partner/ tour/   API + type của từng mảng
│  └─ format.ts, searchFilters.ts...                tiện ích dùng chung
├─ data/                    Dữ liệu tĩnh (danh mục tỉnh/xã, nội dung pháp lý)
└─ styles/                  CSS dùng chung (controls.module.css...)
```

### Quy ước

1. **Gốc thư mục của 1 route** chỉ để: `page.tsx` (+ `layout.tsx`, `loading.tsx`... nếu có),
   component chính của trang (`XxxView.tsx`) và file CSS của trang.
2. **Code chỉ route đó dùng** đặt trong thư mục riêng tư của route:
   - `_components/` — component con
   - `_hooks/` — hook
   - `_lib/` — hàm thuần (tính toán, validate, hằng số) + file test của chúng

   Thư mục bắt đầu bằng `_` không bao giờ thành route, kể cả lỡ đặt `page.tsx` bên trong.
3. **Route con dùng chung với route cha** thì để ở thư mục `_` của route cha — vd. trang
   `/hotel/[id]/room/[roomId]` dùng `RoomCard` từ `hotel/[id]/_components/`.
4. **Dùng ở từ 2 trang (không cùng nhánh) trở lên** → chuyển lên `src/components/`,
   `src/hooks/` hoặc `src/lib/`.
5. **Trang ít file** (dưới ~5) để phẳng, không tạo thư mục `_` chỉ có 1 file.
6. **Import:** code trong cùng route dùng đường dẫn tương đối (`./_components/...`); code
   dùng chung dùng alias `@/` (`@/components/...`, `@/lib/...`). Không import `@/app/...`
   — nếu 2 trang khác nhánh cùng cần, chuyển nó ra `src/` theo quy ước 4.
7. **CSS Module** đặt cạnh component dùng nó. Component con của 1 trang có thể dùng chung
   file CSS của trang (`../checkout.module.css`).
8. **Test** (`*.test.ts`) đặt cạnh file được test. Chỉ test logic thuần, không render component.

## Gọi API

Trình duyệt không gọi thẳng backend (backend chưa mở CORS, và token nằm trong cookie
httpOnly để JavaScript phía client không đọc được). Mọi lời gọi đi qua 3 proxy:

| Proxy | Dùng cho | Client |
|---|---|---|
| `/api/public/*` | Trang công khai (khách sạn, đặt phòng, thanh toán) | `lib/api/public.ts` |
| `/api/account/*` | Khách đã đăng nhập (cookie `mota_acc_*`) | `lib/auth/apiClient.ts` |
| `/api/admin/*` | Cổng `/admin` và `/partner` (cookie `mota_admin_*`) | `lib/admin/apiClient.ts` |

Backend bọc mọi response JSON trong envelope `{ statuscode, error, message, data }`. Các
client tự bóc `data` ra và ném lỗi có `message` đọc được (`lib/api/envelope.ts`), nên
component chỉ làm việc với dữ liệu thật. Backend tắt / treo thì proxy trả `502` / `504`
với envelope tương tự (`lib/api/backendProxy.ts`).

Server Component gọi thẳng backend (server-to-server, không vướng CORS) qua
`lib/hotels/server.ts`, `lib/media/server.ts`.

## Kiểm thử

98 unit test (Vitest) phủ phần logic thuần: hình học và điều hướng của tour 360°, editor tour, trạng thái màn thanh toán,
tính giá và giảm giá, ngày còn trống, proxy và cách đọc lỗi API. Chưa có test giao diện hay end-to-end.

## Trạng thái

Dự án đang phát triển. Việc đang và sắp làm:

- **Bán theo loại phòng:** khách chọn loại phòng và số lượng, hệ thống tự xếp phòng còn trống. Backend đang chuyển
  trước, frontend nối theo sau. Tour 360° sẽ dùng chung nội thất theo loại phòng, riêng hướng nhìn theo từng phòng.
- **Báo ngay khi nhận tiền QR:** backend nhận webhook của SePay, nhưng trang QR chưa tự chuyển sang màn thành công ngay
  lúc tiền về.
- **Nhân viên và vai trò theo khách sạn** trên `/partner`.

## Tài liệu

| File | Nội dung |
|---|---|
| [PRODUCT.md](docs/PRODUCT.md) | Người dùng, mục tiêu và giới hạn của sản phẩm |
| [DESIGN.md](docs/DESIGN.md) | Hệ thống thiết kế |
| [TOUR_360_NAVIGATION.md](docs/TOUR_360_NAVIGATION.md) | Cách khách di chuyển trong tour 360° |
| [TOUR_360_EDITOR.md](docs/TOUR_360_EDITOR.md) | Hướng dẫn dùng editor tour |
| [GUEST_BOOKING_API.md](docs/GUEST_BOOKING_API.md) | API đặt phòng cho khách vãng lai |
| [DISCOUNT_API.md](docs/DISCOUNT_API.md) | API giảm giá |
| [ROOM_TYPE_API.md](docs/ROOM_TYPE_API.md) | API loại phòng hiện dùng |
