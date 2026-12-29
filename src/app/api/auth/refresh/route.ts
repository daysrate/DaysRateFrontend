import { NextResponse, type NextRequest } from "next/server";

import { REFRESHED_COOKIE, REFRESH_COOKIE, callBackend, clearSessionCookies, safeNext, setSessionCookies } from "@/lib/auth/session";

/** Server components send an expired session here; it renews the cookies and returns to the page. */
export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  const base = publicBase(req);
  const toSignIn = () => {
    const res = NextResponse.redirect(new URL(`/sign-in?next=${encodeURIComponent(next)}`, base));
    clearSessionCookies(res);
    return res;
  };

  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  if (!refresh) return toSignIn();
  const { status, body } = await callBackend("token/refresh", { json: { refresh } });
  const data = body as { access?: string; refresh?: string } | null;
  if (status !== 200 || !data?.access) return toSignIn();

  const target = new URL(next, base);
  target.searchParams.set("refreshed", "1"); // lets the page stop retrying if it still can't load the user
  const res = NextResponse.redirect(target);
  // The backend rotates refresh tokens; keep the old one only if it sent no new one.
  setSessionCookies(res, { access: data.access, refresh: data.refresh ?? refresh });
  res.cookies.set(REFRESHED_COOKIE, "1", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 15 });
  return res;
}

/**
 * Where to send the visitor back to. Behind a proxy (Apache -> 127.0.0.1:3016)
 * req.url is the private address, so use the site's public one, keeping the
 * www or bare host the visitor came in on (cookies are per host). Apache
 * appends the real host to X-Forwarded-Host, so only its last entry counts,
 * and only when it is one of the site's own two hosts.
 */
function publicBase(req: NextRequest): string {
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!site) return req.url;
  try {
    const own = new URL(site);
    const bare = own.hostname.replace(/^www\./, "");
    const forwarded = req.headers.get("x-forwarded-host")?.split(",").pop()?.trim().toLowerCase();
    if (forwarded === bare || forwarded === `www.${bare}`) own.hostname = forwarded;
    return own.origin;
  } catch {
    return req.url;
  }
}
