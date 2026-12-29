import { NextResponse, type NextRequest } from "next/server";

import { ACCESS_COOKIE, callBackend } from "@/lib/auth/session";

/**
 * Read-only window onto the platform audit log and its summary, for the staff
 * activity page. Only a fixed set of filter parameters is forwarded. Access is
 * decided by the backend (platform admins with a second-factor session).
 */
const FILTERS = ["category", "action", "actor", "actor_role", "institution", "since", "until", "page", "page_size", "days"];

export async function GET(req: NextRequest) {
  const token = req.cookies.get(ACCESS_COOKIE)?.value;
  if (!token) return NextResponse.json({ code: "session_expired", detail: "Please sign in again." }, { status: 401 });

  const q = new URLSearchParams();
  for (const key of FILTERS) {
    const v = req.nextUrl.searchParams.get(key);
    if (v) q.set(key, v.slice(0, 150));
  }
  const view = req.nextUrl.searchParams.get("view") === "summary" ? "platform-admin/audit-log/summary" : "platform-admin/audit-log";
  const { status, body } = await callBackend(view, { method: "GET", token, query: q.toString() });
  if (status === 401) return NextResponse.json({ code: "session_expired", detail: "Please sign in again." }, { status: 401 });
  const res = NextResponse.json(body ?? {}, { status });
  res.headers.set("Cache-Control", "no-store");
  return res;
}
