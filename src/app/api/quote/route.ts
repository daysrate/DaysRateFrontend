import { NextResponse, type NextRequest } from "next/server";

import { DELIVERY_METHODS } from "@/lib/api/types";
import { backendUrl, isSameOrigin } from "@/lib/auth/session";

const CODE = /^[A-Z]{3}$/;
const AMOUNT = /^\d{1,12}(\.\d{1,2})?$/;

/**
 * Live best-offer preview for the landing calculator. Forwards to the
 * backend's non-persisted `comparisons/calculate`; a full search (which is
 * recorded and can be handed off) still happens on /compare.
 */
export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ detail: "Invalid request." }, { status: 400 });
  }
  const from = String(body.from ?? "").toUpperCase();
  const to = String(body.to ?? "").toUpperCase();
  const amount = String(body.amount ?? "").replace(/,/g, "").trim();
  const method = String(body.method ?? "");
  if (!CODE.test(from) || !CODE.test(to) || from === to || !AMOUNT.test(amount) || Number(amount) <= 0) {
    return NextResponse.json({ detail: "Invalid request." }, { status: 400 });
  }
  if (method && !(DELIVERY_METHODS as readonly string[]).includes(method)) {
    return NextResponse.json({ detail: "Invalid request." }, { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(backendUrl("comparisons/calculate"), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ send_currency: from, receive_currency: to, send_amount: amount, ...(method ? { delivery_method: method } : {}) }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ detail: "Unavailable." }, { status: 502 });
  }
  if (!upstream.ok) return NextResponse.json({ detail: "Unavailable." }, { status: upstream.status === 404 ? 404 : 502 });
  return NextResponse.json(await upstream.json(), { headers: { "Cache-Control": "no-store" } });
}
