import { NextResponse, type NextRequest } from "next/server";

import { ACCESS_COOKIE, REFRESH_COOKIE, callBackend, clearSessionCookies, isSameOrigin } from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  const access = req.cookies.get(ACCESS_COOKIE)?.value;
  const refresh = req.cookies.get(REFRESH_COOKIE)?.value;
  // Best effort: revoke the refresh token, but always end the local session.
  if (access && refresh) await callBackend("auth/logout", { token: access, json: { refresh } }).catch(() => null);
  const res = NextResponse.json({ status: "signed_out" });
  clearSessionCookies(res);
  return res;
}
