// @vitest-environment node
import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { server } from "@/test/server";
import { DELETE, GET, POST } from "./[...path]/route";

const API = "http://127.0.0.1:8000/api/v1";
const SITE = "http://localhost:3000";
const ctx = (...path: string[]) => ({ params: Promise.resolve({ path }) });

const req = (path: string, init: { method?: string; cookie?: string; origin?: string | null; body?: BodyInit } = {}) =>
  new NextRequest(`${SITE}/api/me/${path}`, {
    method: init.method ?? "GET",
    headers: {
      host: "localhost:3000",
      ...(init.origin === null ? {} : { origin: init.origin ?? SITE }),
      ...(init.cookie ? { cookie: init.cookie } : {}),
      ...(init.body ? { "content-type": "application/json" } : {}),
    },
    body: init.body,
  });

describe("account proxy", () => {
  it("reaches the signed-in user's own watchlist under me/", async () => {
    let auth: string | null = null;
    server.use(
      http.get(`${API}/me/watchlist/`, ({ request }) => {
        auth = request.headers.get("authorization");
        return HttpResponse.json([]);
      }),
    );
    const res = await GET(req("watchlist", { cookie: "dr_access=TOKEN" }), ctx("watchlist"));
    expect(res.status).toBe(200);
    expect(auth).toBe("Bearer TOKEN");
  });

  it("forwards a new alert and a delete by id", async () => {
    let posted: unknown;
    server.use(
      http.post(`${API}/me/alerts/`, async ({ request }) => {
        posted = await request.json();
        return HttpResponse.json({ id: 3 }, { status: 201 });
      }),
      http.delete(`${API}/me/alerts/3/`, () => new HttpResponse(null, { status: 204 })),
    );
    const body = JSON.stringify({ send_currency: "USD", receive_currency: "NGN", send_amount: "100", target_payout: "160000" });
    expect((await POST(req("alerts", { method: "POST", cookie: "dr_access=T", body }), ctx("alerts"))).status).toBe(201);
    expect(posted).toEqual(JSON.parse(body));
    expect((await DELETE(req("alerts/3", { method: "DELETE", cookie: "dr_access=T" }), ctx("alerts", "3"))).status).toBe(204);
  });

  it("reads the user's connected phones but never registers one from the web", async () => {
    server.use(http.get(`${API}/me/push-devices/`, () => HttpResponse.json([{ platform: "ios", platform_label: "iOS" }])));
    const read = await GET(req("push-devices", { cookie: "dr_access=TOKEN" }), ctx("push-devices"));
    expect(read.status).toBe(200);
    const write = await POST(req("push-devices", { method: "POST", cookie: "dr_access=TOKEN", body: "{}" }), ctx("push-devices"));
    expect(write.status).toBe(404);
  });

  it("reaches nothing else under me/", async () => {
    for (const path of [["password"], ["delete-account"], ["push-devices", "remove"], ["staff-roles"], ["alerts", "3", "x"], ["watchlist", "abc"]]) {
      const res = await GET(req(path.join("/"), { cookie: "dr_access=T" }), ctx(...path));
      expect(res.status, path.join("/")).toBe(404);
    }
  });

  it("refuses a cross-site change and a missing session", async () => {
    const cross = await DELETE(req("alerts/3", { method: "DELETE", cookie: "dr_access=T", origin: "https://evil.example" }), ctx("alerts", "3"));
    expect(cross.status).toBe(403);
    const anon = await GET(req("alerts"), ctx("alerts"));
    expect(anon.status).toBe(401);
  });
});
