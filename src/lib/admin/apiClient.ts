import { errorMessageFrom, readEnvelope, unwrapEnvelope } from "@/lib/api/envelope";

export class AdminApiError extends Error {
  status: number;
  payload: unknown;

  constructor(message: string, status: number, payload: unknown) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

// Backend trả lỗi 409 (Confict) dưới dạng { error: string | string[] } — gom về mảng
// dòng để hiển thị thành danh sách (vd. các hotspot sẽ mất khi xoá panorama/phòng).
export function conflictLines(e: AdminApiError): string[] {
  const err = (e.payload as { error?: unknown } | null)?.error;
  if (Array.isArray(err)) return err.map(String);
  return [typeof err === "string" ? err : e.message];
}

export const adminFetch = <T>(path: string, init?: RequestInit) => proxyFetch<T>(`/api/admin/${path}`, init);
// API /api/manager/** của backend (chủ/nhân viên khách sạn) — cùng phiên đăng nhập.
export const managerFetch = <T>(path: string, init?: RequestInit) => proxyFetch<T>(`/api/manager/${path}`, init);

async function proxyFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    credentials: "same-origin",
  });

  const payload = await readEnvelope(res);

  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined") {
      // Cùng 1 phiên/proxy cho cả 2 cổng — hết phiên thì về đúng trang đăng nhập của cổng đang dùng.
      window.location.href = window.location.pathname.startsWith("/partner") ? "/partner/login" : "/admin/login";
    }
    throw new AdminApiError(errorMessageFrom(payload, res.statusText), res.status, payload);
  }

  return unwrapEnvelope<T>(payload);
}

export const adminGet = <T>(path: string) => adminFetch<T>(path, { method: "GET" });
export const adminPost = <T>(path: string, body: unknown) =>
  adminFetch<T>(path, { method: "POST", body: JSON.stringify(body) });
export const adminPut = <T>(path: string, body: unknown) =>
  adminFetch<T>(path, { method: "PUT", body: JSON.stringify(body) });
export const adminDelete = <T>(path: string) => adminFetch<T>(path, { method: "DELETE" });

export const managerGet = <T>(path: string) => managerFetch<T>(path, { method: "GET" });
export const managerPost = <T>(path: string, body: unknown) =>
  managerFetch<T>(path, { method: "POST", body: JSON.stringify(body) });
export const managerPut = <T>(path: string, body: unknown) =>
  managerFetch<T>(path, { method: "PUT", body: JSON.stringify(body) });
export const managerDelete = <T>(path: string) => managerFetch<T>(path, { method: "DELETE" });
