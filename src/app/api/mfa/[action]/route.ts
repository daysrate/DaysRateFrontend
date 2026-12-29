import { NextResponse, type NextRequest } from "next/server";

import { ACCESS_COOKIE, callBackend, isSameOrigin, setSessionCookies } from "@/lib/auth/session";

/**
 * Two-step verification setup for the signed-in user. Maps a fixed set of
 * actions to the backend; tokens that come back are put in cookies, never
 * handed to the page.
 */
const ACTIONS: Record<string, { method: "GET" | "POST"; path: string }> = {
  status: { method: "GET", path: "mfa/status" },
  setup: { method: "POST", path: "mfa/setup" },
  confirm: { method: "POST", path: "mfa/confirm" },
  "recovery-codes": { method: "POST", path: "mfa/recovery-codes" },
  disable: { method: "POST", path: "mfa/disable" },
};

async function handle(req: NextRequest, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  const spec = Object.hasOwn(ACTIONS, action) ? ACTIONS[action] : undefined;
  if (!spec || req.method !== spec.method) return NextResponse.json({ detail: "Not found." }, { status: 404 });
  if (spec.method === "POST" && !isSameOrigin(req)) return NextResponse.json({ detail: "Forbidden" }, { status: 403 });

  const token = req.cookies.get(ACCESS_COOKIE)?.value;
  if (!token) return NextResponse.json({ code: "session_expired", detail: "Please sign in again." }, { status: 401 });

  let json: unknown;
  if (spec.method === "POST") {
    const input = (await req.json().catch(() => ({}))) as { code?: unknown };
    json = typeof input.code === "string" ? { code: input.code } : {};
  }
  const { status, body } = await callBackend(spec.path, { method: spec.method, token, json });
  if (status === 401) return NextResponse.json({ code: "session_expired", detail: "Please sign in again." }, { status: 401 });

  const data = body && typeof body === "object" ? { ...(body as Record<string, unknown>) } : {};
  const tokens = { access: data.access, refresh: data.refresh };
  delete data.access;
  delete data.refresh;
  const res = status === 204 ? new NextResponse(null, { status }) : NextResponse.json(data, { status });
  res.headers.set("Cache-Control", "no-store");
  if (status === 200 && action === "confirm" && typeof tokens.access === "string" && typeof tokens.refresh === "string") {
    // The new session has passed the second factor; replace the old, restricted one.
    setSessionCookies(res, { access: tokens.access, refresh: tokens.refresh });
  }
  return res;
}

export { handle as GET, handle as POST };
