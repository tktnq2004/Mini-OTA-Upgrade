import { getManagerApiBaseUrl } from "@/lib/admin/session";
import { createBackendProxy } from "@/lib/api/backendSessionProxy";

// /api/manager/* -> backend /api/manager/*: API quản lý của chủ/nhân viên khách sạn. Backend
// tự lấy hotel từ token, không nhận hotelId từ request.
const handle = createBackendProxy(getManagerApiBaseUrl);

export { handle as GET, handle as POST, handle as PUT, handle as DELETE, handle as PATCH };
