import { NextResponse, type NextRequest } from "next/server";

import { signedInProxy } from "@/lib/auth/proxy";

/**
 * Signed-in pass-through for a customer's own watchlist and rate alerts:
 * `watchlist`, `watchlist/<id>`, `alerts`, `alerts/<id>` and nothing else
 * under the backend's `me/`; plus `push-devices`, read-only, so the page
 * can show which phones get alerts (registering a phone is the app's job).
 */
const ROOTS = new Set(["watchlist", "alerts"]);

const forward = signedInProxy({
  prefix: "me/",
  allow: (path) =>
    (path.length === 1 && path[0] === "push-devices") ||
    (ROOTS.has(path[0]) && (path.length === 1 || (path.length === 2 && /^\d{1,12}$/.test(path[1])))),
});

type Context = { params: Promise<{ path: string[] }> };

/** Writes go to the watchlist and alerts only. */
async function write(req: NextRequest, ctx: Context) {
  const { path } = await ctx.params;
  if (path[0] === "push-devices") return NextResponse.json({ detail: "Not found." }, { status: 404 });
  return forward(req, ctx);
}

export { forward as GET, write as POST, write as PATCH, write as DELETE };
