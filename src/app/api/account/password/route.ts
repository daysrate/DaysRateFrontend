import { NextResponse, type NextRequest } from "next/server";

import { ACCESS_COOKIE, callBackend, clearSessionCookies, isSameOrigin } from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  const access = req.cookies.get(ACCESS_COOKIE)?.value;
  if (!access) return NextResponse.json({ detail: "Not signed in." }, { status: 401 });
  const input = (await req.json().catch(() => null)) as { current_password?: unknown; new_password?: unknown } | null;
  if (!input || typeof input.current_password !== "string" || typeof input.new_password !== "string") {
    return NextResponse.json({ detail: "Both passwords are required." }, { status: 400 });
  }
  const { status, body } = await callBackend("me/password", {
    token: access,
    json: { current_password: input.current_password, new_password: input.new_password },
  });
  if (status !== 200) return NextResponse.json(body ?? { detail: "Couldn't change your password." }, { status: status === 429 ? 429 : status >= 500 ? 502 : status });
  // The backend ends every session on a password change, so this one is over too.
  const res = NextResponse.json({ status: "changed" });
  clearSessionCookies(res);
  return res;
}
