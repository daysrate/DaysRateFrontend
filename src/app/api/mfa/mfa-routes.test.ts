// @vitest-environment node
import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { server } from "@/test/server";
import { POST as login } from "../auth/login/route";
import { GET as audit } from "../internal/audit/route";
import { GET as mfaGet, POST as mfaPost } from "./[action]/route";

const API = "http://127.0.0.1:8000/api/v1";
const SITE = "http://localhost:3000";
const base = { host: "localhost:3000", origin: SITE };
const json = { "content-type": "application/json" };
const ctx = (action: string) => ({ params: Promise.resolve({ action }) });
const loginReq = (body: unknown) => new NextRequest(`${SITE}/api/auth/login`, { method: "POST", headers: { ...base, ...json }, body: JSON.stringify(body) });

describe("sign-in second step", () => {
  it("asks for a code, without cookies, when the backend does", async () => {
    server.use(http.post(`${API}/token/obtain/`, () => HttpResponse.json({ code: "mfa_required", detail: "x" }, { status: 400 })));
    const res = await login(loginReq({ email: "a@b.co", password: "pw" }));
    expect(res.status).toBe(401);
    expect((await res.json()).code).toBe("mfa_required");
    expect(res.cookies.get("dr_access")).toBeUndefined();
  });

  it("says when the code was wrong", async () => {
    server.use(http.post(`${API}/token/obtain/`, () => HttpResponse.json({ code: "mfa_invalid", detail: "x" }, { status: 400 })));
    const res = await login(loginReq({ email: "a@b.co", password: "pw", otp: "000000" }));
    expect((await res.json()).code).toBe("mfa_invalid");
    expect(res.cookies.get("dr_access")).toBeUndefined();
  });

  it("forwards the code and reports when setup is still required", async () => {
    let sent: Record<string, unknown> = {};
    server.use(http.post(`${API}/token/obtain/`, async ({ request }) => ((sent = (await request.json()) as Record<string, unknown>), HttpResponse.json({ access: "A", refresh: "R", is_user_verified: true, first_name: "Ada", mfa_enrolment_required: true }))));
    const res = await login(loginReq({ email: "a@b.co", password: "pw", otp: " 123456 " }));
    expect(sent.otp).toBe("123456");
    expect((await res.json()).mfa_enrolment_required).toBe(true);
    expect(res.cookies.get("dr_access")?.value).toBe("A");
  });

  it("omits the code when none was typed", async () => {
    let sent: Record<string, unknown> = {};
    server.use(http.post(`${API}/token/obtain/`, async ({ request }) => ((sent = (await request.json()) as Record<string, unknown>), HttpResponse.json({ access: "A", refresh: "R", is_user_verified: true }))));
    await login(loginReq({ email: "a@b.co", password: "pw", otp: "  " }));
    expect("otp" in sent).toBe(false);
  });
});

describe("/api/mfa/[action]", () => {
  const req = (action: string, init: { method?: string; cookie?: string; origin?: string; body?: unknown } = {}) =>
    new NextRequest(`${SITE}/api/mfa/${action}`, {
      method: init.method ?? "POST",
      headers: { host: "localhost:3000", origin: init.origin ?? SITE, ...(init.cookie ? { cookie: init.cookie } : {}), ...json },
      body: init.method === "GET" ? undefined : JSON.stringify(init.body ?? {}),
    });

  it("only serves known actions with the right method", async () => {
    expect((await mfaPost(req("whatever", { cookie: "dr_access=T" }), ctx("whatever"))).status).toBe(404);
    expect((await mfaPost(req("constructor", { cookie: "dr_access=T" }), ctx("constructor"))).status).toBe(404);
    expect((await mfaPost(req("status", { cookie: "dr_access=T" }), ctx("status"))).status).toBe(404);
  });

  it("refuses cross-site writes and sessionless calls", async () => {
    expect((await mfaPost(req("setup", { cookie: "dr_access=T", origin: "https://evil.example" }), ctx("setup"))).status).toBe(403);
    expect((await mfaPost(req("setup"), ctx("setup"))).status).toBe(401);
  });

  it("returns status", async () => {
    server.use(http.get(`${API}/mfa/status/`, () => HttpResponse.json({ enrolled: false, required: true, recovery_codes_remaining: 0 })));
    const res = await mfaGet(req("status", { method: "GET", cookie: "dr_access=T" }), ctx("status"));
    expect((await res.json()).required).toBe(true);
  });

  it("on confirm, swaps the session cookies and keeps tokens out of the body", async () => {
    server.use(http.post(`${API}/mfa/confirm/`, () => HttpResponse.json({ recovery_codes: ["aaaaa-bbbbb"], access: "NEWA", refresh: "NEWR" })));
    const res = await mfaPost(req("confirm", { cookie: "dr_access=OLD", body: { code: "123456" } }), ctx("confirm"));
    const body = await res.json();
    expect(body.recovery_codes).toEqual(["aaaaa-bbbbb"]);
    expect(JSON.stringify(body)).not.toMatch(/NEWA|NEWR/);
    expect(res.cookies.get("dr_access")?.value).toBe("NEWA");
    expect(res.cookies.get("dr_refresh")?.value).toBe("NEWR");
  });

  it("does not touch cookies when the code is wrong", async () => {
    server.use(http.post(`${API}/mfa/confirm/`, () => HttpResponse.json({ code: "mfa_invalid", detail: "No." }, { status: 400 })));
    const res = await mfaPost(req("confirm", { cookie: "dr_access=OLD", body: { code: "000000" } }), ctx("confirm"));
    expect(res.status).toBe(400);
    expect(res.cookies.get("dr_access")).toBeUndefined();
  });

  it("forwards only the code field", async () => {
    let sent: unknown;
    server.use(http.post(`${API}/mfa/disable/`, async ({ request }) => ((sent = await request.json()), new HttpResponse(null, { status: 204 }))));
    await mfaPost(req("disable", { cookie: "dr_access=T", body: { code: "123456", is_staff: true } }), ctx("disable"));
    expect(sent).toEqual({ code: "123456" });
  });
});

describe("GET /api/internal/audit", () => {
  const get = (qs: string, cookie = "dr_access=T") => new NextRequest(`${SITE}/api/internal/audit?${qs}`, { headers: { host: "localhost:3000", ...(cookie ? { cookie } : {}) } });

  it("forwards only known filters", async () => {
    let url = "";
    server.use(http.get(`${API}/platform-admin/audit-log/`, ({ request }) => ((url = request.url), HttpResponse.json({ count: 0, results: [] }))));
    const res = await audit(get("category=AUTH&actor=a%40b.co&evil=1&page=2"));
    expect(res.status).toBe(200);
    const q = new URL(url).searchParams;
    expect(q.get("category")).toBe("AUTH");
    expect(q.get("page")).toBe("2");
    expect(q.has("evil")).toBe(false);
  });

  it("serves the summary and passes through a 403", async () => {
    server.use(http.get(`${API}/platform-admin/audit-log/summary/`, () => HttpResponse.json({ detail: "no" }, { status: 403 })));
    expect((await audit(get("view=summary"))).status).toBe(403);
  });

  it("needs a session", async () => {
    expect((await audit(get("", ""))).status).toBe(401);
  });
});
