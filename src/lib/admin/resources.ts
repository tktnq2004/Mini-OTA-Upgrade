import { escapeFilterValue } from "@/lib/api/filter";
import { adminDelete, adminGet, adminPost, adminPut } from "./apiClient";
import type {
  Amenity,
  AppUser,
  CurrentAdmin,
  Discount,
  DiscountInput,
  Hotel,
  HotelInput,
  Paginated,
  Permission,
  Role,
  RoleInput,
  Room,
  RoomInput,
  RoomType,
  RoomTypeInput,
  RoomUpdateInput,
  UserInput,
  View,
} from "./types";

export interface ListParams {
  page?: number;
  size?: number;
  query?: string;
}

function buildListQuery({ page = 1, size = 10, query }: ListParams, searchField: string): string {
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("size", String(size));
  if (query?.trim()) params.set("filter", `${searchField}~'*${escapeFilterValue(query)}*'`);
  return params.toString();
}

// ---- Hotels ----
// Địa chỉ nhập vào chỉ là phần "số nhà, tên đường" — backend tự nối thêm
// ", <tên phường>, <tên tỉnh>" vào address khi lưu (HotelService.create),
// nên address trả về sau khi tạo/sửa sẽ khác address bạn gõ.
export interface HotelListParams extends ListParams {
  // Lọc theo ward.province.id / ward.id — đã test thật bằng curl, backend
  // dùng turkraft/spring-filter nên field lồng nhau lọc được thẳng qua dấu
  // chấm, không cần endpoint riêng. wardId ưu tiên hơn provinceId (chọn ward
  // rồi thì không cần gửi cả hai — ward id đã tự suy ra đúng tỉnh).
  // string vì id giờ là mã hành chính VN thật, không còn số tự tăng.
  provinceId?: string | null;
  wardId?: string | null;
  // Vd. "name,asc" — phân trang dần thì cần thứ tự ổn định giữa các trang.
  sort?: string;
}
export const listHotels = ({ page = 1, size = 10, query, provinceId, wardId, sort }: HotelListParams = {}) => {
  const clauses: string[] = [];
  if (query?.trim()) clauses.push(`name~'*${escapeFilterValue(query)}*'`);
  // id giờ là string — phải bọc nháy đơn trong cú pháp filter (turkraft coi
  // giá trị không nháy là số/enum, id dạng "00070" sẽ lỗi parse nếu không bọc).
  if (wardId) clauses.push(`ward.id : '${wardId}'`);
  else if (provinceId) clauses.push(`ward.province.id : '${provinceId}'`);
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("size", String(size));
  if (clauses.length) params.set("filter", clauses.join(" and "));
  if (sort) params.set("sort", sort);
  return adminGet<Paginated<Hotel>>(`hotels?${params.toString()}`);
};
// Tra nhiều hotel theo id trong 1 lần gọi (vd. tên hotel cho các dòng đang hiện ở bảng user).
export const listHotelsByIds = (ids: number[]) => {
  const params = new URLSearchParams();
  params.set("size", String(ids.length));
  params.set("filter", `id in [${ids.join(",")}]`);
  return adminGet<Paginated<Hotel>>(`hotels?${params.toString()}`);
};
export const getHotel = (id: number) => adminGet<Hotel>(`hotels/${id}`);
export const createHotel = (input: HotelInput) => adminPost<Hotel>("hotels", input);
export const updateHotel = (id: number, input: HotelInput) => adminPut<Hotel>("hotels", { id, ...input });
export const deleteHotel = (id: number) => adminDelete<void>(`hotels/${id}`);

// ---- Provinces / Wards — backend trả [{ id, name }] (id = mã, vd. "01", "US-CA") ----
export const listProvinces = () => adminGet<{ id: string; name: string }[]>("provinces");
export const listWardsByProvinceId = (provinceId: string) =>
  adminGet<{ id: string; name: string }[]>(`wards/provinces/${encodeURIComponent(provinceId)}`);

export const createRoom = (input: RoomInput) => adminPost<Room>("rooms", input);
export const getRoom = (id: number) => adminGet<Room>(`rooms/${id}`);
export const updateRoom = (input: RoomUpdateInput) => adminPut<Room>("rooms", input);
// Xoá phòng kéo theo toàn bộ ảnh (thumbnail + panorama) của phòng. cascade = false:
// nếu panorama của phòng đang được hotspot Ở NGOÀI phòng (thường ở hành lang) trỏ tới
// thì BE trả 409 kèm danh sách hotspot; cascade = true: xoá luôn, các hotspot đó biến mất theo.
export const deleteRoom = (id: number, cascade = false) => adminDelete<void>(`rooms/${id}${cascade ? "?cascade=true" : ""}`);
// ---- Room types ----
// Backend đang chạy dùng danh mục loại phòng CHUNG ở /roomtype (không theo hotel như
// docs/ROOM_TYPE_API.md) và không trả hotelId -> gắn hotelId đang quản lý vào cho đủ kiểu RoomType.
export const listRoomTypes = async (hotelId: number): Promise<RoomType[]> => {
  const types = await adminGet<Omit<RoomType, "hotelId">[]>("roomtype");
  return types.map((t) => ({ ...t, hotelId })).sort((a, b) => a.id - b.id);
};
export const getRoomType = (id: number) => adminGet<Omit<RoomType, "hotelId">>(`roomtype/${id}`);
export const createRoomType = async (hotelId: number, input: RoomTypeInput): Promise<RoomType> => {
  const created = await adminPost<Omit<RoomType, "hotelId">>("roomtype", input);
  return { ...created, hotelId };
};
// Loại phòng dùng chung -> sửa ở đây áp cho phòng cùng loại ở MỌI khách sạn.
export const updateRoomType = (id: number, input: RoomTypeInput) =>
  adminPut<Omit<RoomType, "hotelId">>("roomtype", { roomTypeId: id, ...input });
// Còn phòng (của bất kỳ khách sạn nào) thuộc loại này -> 409.
export const deleteRoomType = (id: number) => adminDelete<void>(`roomtype/${id}`);

// ---- Amenities ----
// Xoá amenity trả về List<RoomType> (các loại phòng bị ảnh hưởng) chứ không phải
// void — bỏ qua nội dung trả về, chỉ cần biết đã xoá xong.
export const listAmenities = () => adminGet<Amenity[]>("amenity");
export const createAmenity = (name: string, icon: string) => adminPost<Amenity>("amenity", { name, icon });
export const updateAmenity = (id: number, name: string, icon: string) =>
  adminPut<Amenity>("amenity", { id, name, icon });
export const deleteAmenity = (id: number) => adminDelete<unknown>(`amenity/${id}`).then(() => undefined);

// ---- Views ----
export const listViews = () => adminGet<View[]>("view");
export const createView = (name: string, icon: string) => adminPost<View>("view", { name, icon });
export const updateView = (id: number, name: string, icon: string) =>
  adminPut<View>("view", { id, name, icon });
export const deleteView = (id: number) => adminDelete<unknown>(`view/${id}`).then(() => undefined);

// ---- Users (docs/user-search.md) ----
// Backend lọc bằng 3 query param riêng (không dùng spring-filter `filter=`):
// - emailName: khớp PHẦN ĐẦU email, không phân biệt hoa thường;
// - emailDomain: khớp ĐÚNG domain ("gmail.com" hay "@gmail.com" như nhau);
// - roleId: đúng role id (lấy từ listRoles — dùng chung với form Sửa/Tạo).
//   Chọn role ngang/cao hơn cấp người gọi thì backend trả trang rỗng (không lỗi).
// Param rỗng thì không gửi (backend cũng bỏ qua giá trị rỗng).
export interface UserSearchParams {
  page?: number;
  size?: number;
  emailName?: string;
  emailDomain?: string;
  roleId?: number | null;
}
export const listUsers = ({ page = 1, size = 10, emailName, emailDomain, roleId }: UserSearchParams = {}) => {
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("size", String(size));
  if (emailName?.trim()) params.set("emailName", emailName.trim());
  if (emailDomain?.trim()) params.set("emailDomain", emailDomain.trim());
  if (roleId != null) params.set("roleId", String(roleId));
  return adminGet<Paginated<AppUser>>(`admin/users?${params.toString()}`);
};
// Danh sách domain email (distinct, A–Z) của mọi user — cho dropdown lọc domain.
export const listUserEmailDomains = () => adminGet<string[]>("admin/users/email-domains");
export const getUser = (id: number) => adminGet<AppUser>(`admin/users/${id}`);

export const createUser = (input: UserInput) =>
  adminPost<AppUser>("/users", {
    email: input.email,
    password: input.password,
    phone: input.phone,
    fullName: input.fullName,
    username: input.username,
    hotelId: input.hotelId ?? undefined,
  });

export const updateUser = (id: number, input: UserInput) =>
  adminPut<AppUser>(`admin/users/${id}`, {
    email: input.email,
    password: input.password || undefined,
    phone: input.phone,
    fullName: input.fullName,
    username: input.username,
    hotelId: input.hotelId ?? undefined,
    roleId: input.roleId ?? undefined,
  });
export const deleteUser = (id: number) => adminDelete<void>(`admin/users/${id}`);

// "Gửi link đặt lại mật khẩu" ở form Sửa — quyền đặt mật khẩu THỨ 2 của
// admin, bên cạnh gõ thẳng mật khẩu mới vào field password ở trên. Gọi chung
// endpoint public /auth/forgot-password (chỉ cần email, backend tự tìm đúng
// user đó) — adminFetch vẫn đính kèm Bearer token của admin, vô hại vì
// endpoint này permitAll và không đọc token.
export const sendUserPasswordResetLink = (email: string) => adminPost<void>("auth/forgot-password", { email });

// ---- Discounts (docs/DISCOUNT_API.md mục 3) ----
// Phạm vi hotel do BACKEND quyết định theo người gọi: admin hệ thống (hotelId
// = 0) thấy tất cả và có thể lọc 1 hotel qua param hotelId; owner/staff luôn
// chỉ nhận discount của hotel mình, param hotelId bị bỏ qua.
export interface DiscountListParams extends ListParams {
  hotelId?: number | null;
}
export const listDiscounts = ({ page = 1, size = 10, query, hotelId }: DiscountListParams = {}) => {
  const params = new URLSearchParams(buildListQuery({ page, size, query }, "name"));
  if (hotelId) params.set("hotelId", String(hotelId));
  return adminGet<Paginated<Discount>>(`discounts?${params.toString()}`);
};
export const getDiscount = (id: number) => adminGet<Discount>(`discounts/${id}`);
export const createDiscount = (input: DiscountInput) => adminPost<Discount>("discounts", input);
export const updateDiscount = (id: number, input: DiscountInput) => adminPut<Discount>(`discounts/${id}`, input);
export const deleteDiscount = (id: number) => adminDelete<void>(`discounts/${id}`);

export const listRoles = () => adminGet<Role[]>("roles");
export const getRole = (id: number) => adminGet<Role>(`roles/${id}`);
export const createRole = (input: RoleInput) => adminPost<Role>("roles", input);
export const deleteRole = (id: number) => adminDelete<void>(`roles/${id}`);
export const replaceRolePermissions = (id: number, permissionIds: number[]) =>
  adminPut<Role>(`roles/${id}/permissions`, { permissionIds });

// ---- Danh tính + quyền của chính user đang đăng nhập ----
export const getMyAccess = () => adminGet<CurrentAdmin>("auth/me");

export function derivePermissionCatalog(roles: Role[]): Permission[] {
  const byId = new Map<number, Permission>();
  for (const role of roles) {
    for (const permission of role.permissions ?? []) {
      byId.set(permission.id, permission);
    }
  }
  return Array.from(byId.values()).sort((a, b) => a.module.localeCompare(b.module) || a.id - b.id);
}
