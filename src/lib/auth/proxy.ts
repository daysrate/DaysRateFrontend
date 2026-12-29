import { NextResponse, type NextRequest } from "next/server";

import { ACCESS_COOKIE, backendUrl, isSameOrigin } from "./session";

const SEGMENT = /^[A-Za-z0-9_-]+$/;
const METHODS_WITH_BODY = new Set(["POST", "PUT", "PATCH"]);

type Context = { params: Promise<{ path: string[] }> };

/**
 * A signed-in pass-through to the Django API. `allow` decides which paths
 * can be asked for at all; the bearer token comes from the httpOnly cookie,
 * and every state-changing call must be same-origin. Authorisation itself
 * is the backend's job; this only narrows what can be asked.
 */
export function signedInProxy({ allow, prefix = "" }: { allow: (path: string[]) => boolean; prefix?: string }) {
  return async function forward(req: NextRequest, { params }: Context) {
    const { path } = await params;
    if (!path.length || !path.every((s) => SEGMENT.test(s)) || !allow(path)) {
      return NextResponse.json({ detail: "Not found." }, { status: 404 });
    }
    if (req.method !== "GET" && !isSameOrigin(req)) return NextResponse.json({ detail: "Forbidden" }, { status: 403 });

    const token = req.cookies.get(ACCESS_COOKIE)?.value;
    if (!token) return NextResponse.json({ code: "session_expired", detail: "Please sign in again." }, { status: 401 });

    const headers: Record<string, string> = { Authorization: `Bearer ${token}`, Accept: req.headers.get("accept") ?? "application/json" };
    const contentType = req.headers.get("content-type");
    if (contentType) headers["Content-Type"] = contentType;

    let upstream: Response;
    try {
      upstream = await fetch(`${backendUrl(prefix + path.join("/"))}${req.nextUrl.search}`, {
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
  };
}
