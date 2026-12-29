import { NextResponse, type NextRequest } from "next/server";

import { ACCESS_COOKIE, backendUrl, isSameOrigin } from "@/lib/auth/session";

/**
 * Signed-in pass-through for the staff screens. Only the platform-admin
 * APIs and the caller's own staff roles are reachable; the bearer token comes
 * from the httpOnly cookie and every state-changing call must be same-origin.
 * Who may do what is decided by the backend (role, second factor, conflicts
 * of interest); this only narrows what can be asked.
 */
const SEGMENT = /^[A-Za-z0-9_-]+$/;
const METHODS_WITH_BODY = new Set(["POST", "PUT", "PATCH"]);

function allowed(path: string[]) {
  if (!path.length || !path.every((s) => SEGMENT.test(s))) return false;
  if (path[0] === "platform-admin") return path.length > 1;
  return path.length === 2 && path[0] === "me" && path[1] === "staff-roles";
}

async function forward(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  if (!allowed(path)) return NextResponse.json({ detail: "Not found." }, { status: 404 });
  if (req.method !== "GET" && !isSameOrigin(req)) return NextResponse.json({ detail: "Forbidden" }, { status: 403 });

  const token = req.cookies.get(ACCESS_COOKIE)?.value;
  if (!token) return NextResponse.json({ code: "session_expired", detail: "Please sign in again." }, { status: 401 });

  const headers: Record<string, string> = { Authorization: `Bearer ${token}`, Accept: req.headers.get("accept") ?? "application/json" };
  const contentType = req.headers.get("content-type");
  if (contentType) headers["Content-Type"] = contentType;

  let upstream: Response;
  try {
    upstream = await fetch(`${backendUrl(path.join("/"))}${req.nextUrl.search}`, {
      method: req.method,
      headers,
      body: METHODS_WITH_BODY.has(req.method) ? await req.arrayBuffer() : undefined,
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    return NextResponse.json({ detail: "Days Rate is unavailable right now. Try again shortly." }, { status: 502 });
  }

  if (upstream.status === 401) return NextResponse.json({ code: "session_expired", detail: "Please sign in again." }, { status: 401 });

  const out = new Headers({ "Cache-Control": "no-store" });
  for (const name of ["content-type", "content-disposition"]) {
    const v = upstream.headers.get(name);
    if (v) out.set(name, v);
  }
  return new NextResponse(upstream.status === 204 ? null : upstream.body, { status: upstream.status, headers: out });
}

export { forward as GET, forward as POST, forward as PATCH, forward as PUT, forward as DELETE };
