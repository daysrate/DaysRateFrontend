import type { NextRequest, NextResponse } from "next/server";

/**
 * Sign-in state lives in httpOnly cookies set by Next route handlers, so page
 * scripts never see a token. The refresh cookie is scoped to /api/auth.
 */
export const ACCESS_COOKIE = "dr_access";
export const REFRESH_COOKIE = "dr_refresh";
/** Set for a few seconds after a renewal so a page that still can't load the user sends them to sign in instead of looping. */
export const REFRESHED_COOKIE = "dr_refreshed";

const ACCESS_MAX_AGE = 60 * 60 * 2; // matches the backend's 120-minute access token
const REFRESH_MAX_AGE = 60 * 60 * 24 * 7; // and its 7-day refresh token

const cookieBase = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
});

export function backendUrl(path: string): string {
  const base = process.env.API_BASE_URL ?? "http://127.0.0.1:8000";
  return `${base}/api/v1/${path.replace(/^\/+|\/+$/g, "")}/`;
}

export function setSessionCookies(res: NextResponse, tokens: { access: string; refresh: string }) {
  res.cookies.set(ACCESS_COOKIE, tokens.access, { ...cookieBase(), path: "/", maxAge: ACCESS_MAX_AGE });
  res.cookies.set(REFRESH_COOKIE, tokens.refresh, { ...cookieBase(), path: "/api/auth", maxAge: REFRESH_MAX_AGE });
}

export function clearSessionCookies(res: NextResponse) {
  res.cookies.set(ACCESS_COOKIE, "", { ...cookieBase(), path: "/", maxAge: 0 });
  res.cookies.set(REFRESH_COOKIE, "", { ...cookieBase(), path: "/api/auth", maxAge: 0 });
}

/**
 * State-changing requests must come from this site's own pages. Behind a proxy
 * that doesn't pass the public Host on (e.g. Apache .htaccess forwarding to
 * 127.0.0.1), the Host header is the private address, so the site's configured
 * public origin (NEXT_PUBLIC_SITE_URL) is accepted too. Browsers set Origin
 * themselves, so another site's page can't claim it.
 */
export function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  let from: URL;
  try {
    from = new URL(origin);
  } catch {
    return false;
  }
  const host = req.headers.get("host");
  if (host && from.host === host) return true;
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!site) return false;
  try {
    // The site's own address, with and without "www.", since both serve it.
    const own = new URL(site);
    const bare = own.hostname.replace(/^www\./, "");
    return from.protocol === own.protocol && from.port === own.port && (from.hostname === bare || from.hostname === `www.${bare}`);
  } catch {
    return false;
  }
}

/** Only ever redirect to a path on this site. */
export function safeNext(next: string | null | undefined, fallback = "/account"): string {
  // Control characters too: URL parsing drops tab and newline, so "/\t/evil.example" would become "//evil.example".
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\") || /[\u0000-\u001f\u007f]/.test(next)) return fallback;
  return next;
}

/** The user id inside an access token we issued ourselves (not a trust decision: the API checks the signature). */
export function userIdFromAccessToken(token: string): number | null {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")) as { user_id?: unknown; exp?: unknown };
    if (typeof payload.exp === "number" && payload.exp * 1000 <= Date.now()) return null;
    // simplejwt serialises the id as a string ("1"); older versions used a number.
    const id = typeof payload.user_id === "string" && /^\d+$/.test(payload.user_id) ? Number(payload.user_id) : payload.user_id;
    return typeof id === "number" && Number.isSafeInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

export type BackendResult = { status: number; body: unknown };

export async function callBackend(path: string, init: { method?: string; json?: unknown; token?: string; query?: string } = {}): Promise<BackendResult> {
  const response = await fetch(`${backendUrl(path)}${init.query ? `?${init.query}` : ""}`, {
    method: init.method ?? "POST",
    headers: {
      Accept: "application/json",
      ...(init.json !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}),
    },
    body: init.json !== undefined ? JSON.stringify(init.json) : undefined,
    cache: "no-store",
  });
  const text = await response.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  return { status: response.status, body };
}
