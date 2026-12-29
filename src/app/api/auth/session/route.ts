import { NextResponse, type NextRequest } from "next/server";

import { ACCESS_COOKIE, userIdFromAccessToken } from "@/lib/auth/session";

/** Lets the header show "Sign in" or "Account". Reveals nothing but whether a live session cookie exists. */
export async function GET(req: NextRequest) {
  const token = req.cookies.get(ACCESS_COOKIE)?.value;
  const res = NextResponse.json({ authenticated: !!token && userIdFromAccessToken(token) !== null });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
