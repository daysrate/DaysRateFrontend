// @vitest-environment node
import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { server } from "@/test/server";
import { GET, POST } from "./[...path]/route";

const API = "http://127.0.0.1:8000/api/v1";
const SITE = "http://localhost:3000";
const ctx = (...path: string[]) => ({ params: Promise.resolve({ path }) });
const req = (path: string, init: { method?: string; cookie?: string; origin?: string | null; body?: string } = {}) =>
  new NextRequest(`${SITE}/api/internal/${path}`, {
    method: init.method ?? "GET",
    headers: { host: "localhost:3000", "content-type": "application/json", ...(init.origin === null ? {} : { origin: init.origin ?? SITE }), ...(init.cookie ? { cookie: init.cookie } : {}) },
    body: init.body,
  });

describe("staff proxy", () => {
  it("passes platform-admin calls through with the bearer token", async () => {
    let auth: string | null = null;
    server.use(http.get(`${API}/platform-admin/verifications/`, ({ request }) => ((auth = request.headers.get("authorization")), HttpResponse.json([]))));
    const res = await GET(req("platform-admin/verifications", { cookie: "dr_access=T" }), ctx("platform-admin", "verifications"));
    expect(res.status).toBe(200);
    expect(auth).toBe("Bearer T");
  });

  it("passes the caller's own staff roles", async () => {
    server.use(http.get(`${API}/me/staff-roles/`, () => HttpResponse.json({ any: false })));
    const res = await GET(req("me/staff-roles", { cookie: "dr_access=T" }), ctx("me", "staff-roles"));
    expect(res.status).toBe(200);
  });

  it.each([
    [["institutions", "me"]],
    [["me", "preferences"]],
    [["me"]],
    [["platform-admin"]],
    [["token", "obtain"]],
    [["admin", "login"]],
    [["platform-admin", "..", "token"]],
    [["platform-admin", "a%2Fb"]],
  ])("refuses %j", async (path) => {
    const res = await GET(req(path.join("/"), { cookie: "dr_access=T" }), ctx(...path));
    expect(res.status).toBe(404);
  });

  it("refuses a state-changing call from another origin", async () => {
    const res = await POST(req("platform-admin/documents/1/review", { method: "POST", cookie: "dr_access=T", origin: "https://evil.example", body: "{}" }), ctx("platform-admin", "documents", "1", "review"));
    expect(res.status).toBe(403);
  });

  it("refuses a state-changing call with no origin at all", async () => {
    const res = await POST(req("platform-admin/documents/1/review", { method: "POST", cookie: "dr_access=T", origin: null, body: "{}" }), ctx("platform-admin", "documents", "1", "review"));
    expect(res.status).toBe(403);
  });

  it("asks to sign in when there is no session, and passes a lapsed one on", async () => {
    expect((await GET(req("platform-admin/verifications"), ctx("platform-admin", "verifications"))).status).toBe(401);
    server.use(http.get(`${API}/platform-admin/verifications/`, () => HttpResponse.json({ detail: "x" }, { status: 401 })));
    const res = await GET(req("platform-admin/verifications", { cookie: "dr_access=OLD" }), ctx("platform-admin", "verifications"));
    expect((await res.json()).code).toBe("session_expired");
  });

  it("shows the backend's refusal (for example, no second factor)", async () => {
    server.use(http.get(`${API}/platform-admin/audit-log/`, () => HttpResponse.json({ code: "mfa_required", detail: "Set up two-step verification." }, { status: 403 })));
    const res = await GET(req("platform-admin/audit-log", { cookie: "dr_access=T" }), ctx("platform-admin", "audit-log"));
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe("mfa_required");
  });

  it("forwards the body of a decision", async () => {
    let body: unknown;
    server.use(http.post(`${API}/platform-admin/verifications/4/decide/`, async ({ request }) => ((body = await request.json()), HttpResponse.json({ ok: true }))));
    const res = await POST(req("platform-admin/verifications/4/decide", { method: "POST", cookie: "dr_access=T", body: JSON.stringify({ status: "APPROVED" }) }), ctx("platform-admin", "verifications", "4", "decide"));
    expect(res.status).toBe(200);
    expect(body).toEqual({ status: "APPROVED" });
  });
});
