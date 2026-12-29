import { NextResponse, type NextRequest } from "next/server";

import { ACCESS_COOKIE, callBackend, clearSessionCookies, isSameOrigin } from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  const access = req.cookies.get(ACCESS_COOKIE)?.value;
  if (!access) return NextResponse.json({ detail: "Not signed in." }, { status: 401 });
  const { status } = await callBackend("auth/logout-all", { token: access });
  if (status !== 205 && status !== 200) return NextResponse.json({ detail: "Couldn't sign out everywhere. Try again." }, { status: status === 401 ? 401 : 502 });
  const res = NextResponse.json({ status: "signed_out_everywhere" });
  clearSessionCookies(res);
  return res;
}
