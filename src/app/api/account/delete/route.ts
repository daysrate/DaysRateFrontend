import { NextResponse, type NextRequest } from "next/server";

import { ACCESS_COOKIE, callBackend, clearSessionCookies, isSameOrigin } from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  const access = req.cookies.get(ACCESS_COOKIE)?.value;
  if (!access) return NextResponse.json({ detail: "Not signed in." }, { status: 401 });
  const input = (await req.json().catch(() => null)) as { password?: unknown } | null;
  if (!input || typeof input.password !== "string") return NextResponse.json({ detail: "Your password is required." }, { status: 400 });
  const { status, body } = await callBackend("me/delete-account", { token: access, json: { password: input.password } });
  if (status !== 204 && status !== 200) return NextResponse.json(body ?? { detail: "Couldn't delete your account." }, { status: status === 429 ? 429 : status >= 500 ? 502 : status });
  const res = NextResponse.json({ status: "deleted" });
  clearSessionCookies(res);
  return res;
}
