import { NextRequest, NextResponse } from "next/server";
import { ACCESS_COOKIE, REFRESH_COOKIE, refreshBackendSession } from "@/lib/admin/session";
import { BACKEND_TIMEOUT_MS, backendUnavailable } from "@/lib/api/backendProxy";

// Proxy chung cho mọi request admin/manager -> backend Mini-OTA (Spring Boot).
// Lý do cần proxy thay vì FE gọi thẳng: backend chưa cấu hình CORS, và ta
// không muốn access token nằm trong JS phía client (cookie httpOnly an toàn
// hơn) — xem trao đổi lúc thiết kế.
async function forward(base: string, req: NextRequest, path: string[], accessToken: string, bodyText: string | undefined) {
  const url = `${base}/${path.join("/")}${req.nextUrl.search}`;
  const hasBody = bodyText !== undefined && req.method !== "GET" && req.method !== "HEAD";
  return fetch(url, {
    method: req.method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(hasBody ? { "Content-Type": "application/json" } : {}),
    },
    body: hasBody ? bodyText : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(BACKEND_TIMEOUT_MS),
  });
}

// getBase: gốc URL backend mà proxy nối path vào (vd. .../api/v1 hoặc .../api/manager).
export function createBackendProxy(getBase: () => string) {
  return async function handle(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
    const { path } = await context.params;
    const accessToken = req.cookies.get(ACCESS_COOKIE)?.value;
    const refreshToken = req.cookies.get(REFRESH_COOKIE)?.value;

    if (!accessToken) {
      return NextResponse.json({ message: "Chưa đăng nhập" }, { status: 401 });
    }

    const bodyText = req.method === "GET" || req.method === "HEAD" ? undefined : await req.text();

    let backendRes: Response;
    let refreshedCookies: { accessToken: string; accessMaxAge: number; refreshToken?: string; refreshMaxAge?: number } | null = null;
    let responseText: string;
    try {
      backendRes = await forward(getBase(), req, path, accessToken, bodyText);
      if (backendRes.status === 401 && refreshToken) {
        const refreshed = await refreshBackendSession(refreshToken);
        if (refreshed) {
          refreshedCookies = refreshed;
          backendRes = await forward(getBase(), req, path, refreshed.accessToken, bodyText);
        }
      }
      responseText = await backendRes.text();
    } catch (err) {
      // Không đụng cookie: backend chết không có nghĩa là phiên hết hạn.
      return backendUnavailable(err, `${req.method} ${path.join("/")}`);
    }

    const contentType = backendRes.headers.get("content-type") ?? "application/json";
    const res = new NextResponse(responseText, {
      status: backendRes.status,
      headers: { "content-type": contentType },
    });

    if (refreshedCookies) {
      res.cookies.set(ACCESS_COOKIE, refreshedCookies.accessToken, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: refreshedCookies.accessMaxAge,
      });
      if (refreshedCookies.refreshToken) {
        res.cookies.set(REFRESH_COOKIE, refreshedCookies.refreshToken, {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          maxAge: refreshedCookies.refreshMaxAge ?? refreshedCookies.accessMaxAge,
        });
      }
    } else if (backendRes.status === 401) {
      res.cookies.delete(ACCESS_COOKIE);
      res.cookies.delete(REFRESH_COOKIE);
    }

    return res;
  };
}
