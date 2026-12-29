// @vitest-environment node
import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { server } from "@/test/server";
import { POST as login } from "./login/route";
import { POST as logout } from "./logout/route";
import { GET as refresh } from "./refresh/route";
import { POST as changePassword } from "../account/password/route";

const API = "http://127.0.0.1:8000/api/v1";
const SITE = "http://localhost:3000";

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest(`${SITE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", host: "localhost:3000", origin: SITE, ...headers },
    body: JSON.stringify(body),
  });
}

const tokenReply = (extra: Record<string, unknown> = {}) => ({ access: "ACCESS", refresh: "REFRESH", is_user_verified: true, first_name: "Ada", ...extra });

describe("POST /api/auth/login", () => {
  it("sets httpOnly cookies and never returns a token in the body", async () => {
    server.use(http.post(`${API}/token/obtain/`, () => HttpResponse.json(tokenReply())));
    const res = await login(post("/api/auth/login", { email: "Ada@Example.com", password: "pw" }));
    expect(res.status).toBe(200);
    expect(JSON.stringify(await res.json())).not.toMatch(/ACCESS|REFRESH/);
    const access = res.cookies.get("dr_access");
    const refreshCookie = res.cookies.get("dr_refresh");
    expect(access).toMatchObject({ value: "ACCESS", httpOnly: true, sameSite: "lax", path: "/" });
    expect(refreshCookie).toMatchObject({ value: "REFRESH", httpOnly: true, path: "/api/auth" });
  });

  it("lowercases the email it sends to the backend", async () => {
    let sent: unknown;
    server.use(
      http.post(`${API}/token/obtain/`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(tokenReply());
      }),
    );
    await login(post("/api/auth/login", { email: " Ada@Example.com ", password: "pw" }));
    expect(sent).toEqual({ email: "ada@example.com", password: "pw" });
  });

  it("gives no session to an unverified account", async () => {
    server.use(http.post(`${API}/token/obtain/`, () => HttpResponse.json(tokenReply({ is_user_verified: false }))));
    const res = await login(post("/api/auth/login", { email: "a@b.co", password: "pw" }));
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe("email_unverified");
    expect(res.cookies.get("dr_access")).toBeUndefined();
  });

  it("shows the confirm-email step when the backend withholds the token", async () => {
    server.use(http.post(`${API}/token/obtain/`, () => HttpResponse.json({ code: "email_unverified", detail: "x" }, { status: 403 })));
    const res = await login(post("/api/auth/login", { email: "a@b.co", password: "pw" }));
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe("email_unverified");
    expect(res.cookies.get("dr_access")).toBeUndefined();
  });

  it("tells a locked-out person how long to wait", async () => {
    server.use(http.post(`${API}/token/obtain/`, () => HttpResponse.json({ code: "account_locked", detail: "x", retry_after: 840 }, { status: 429 })));
    const res = await login(post("/api/auth/login", { email: "a@b.co", password: "pw" }));
    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.code).toBe("account_locked");
    expect(body.detail).toContain("14 minutes");
    expect(res.cookies.get("dr_access")).toBeUndefined();
  });

  it("gives no session to a banned account", async () => {
    server.use(http.post(`${API}/token/obtain/`, () => HttpResponse.json(tokenReply({ is_user_ban: true }))));
    const res = await login(post("/api/auth/login", { email: "a@b.co", password: "pw" }));
    expect(res.status).toBe(403);
    expect(res.cookies.get("dr_access")).toBeUndefined();
  });

  it("answers wrong credentials generically", async () => {
    server.use(http.post(`${API}/token/obtain/`, () => HttpResponse.json({ non_field_errors: ["No active account found"] }, { status: 400 })));
    const res = await login(post("/api/auth/login", { email: "a@b.co", password: "bad" }));
    expect(res.status).toBe(401);
    expect(res.cookies.get("dr_access")).toBeUndefined();
  });

  it("passes rate limiting through", async () => {
    server.use(http.post(`${API}/token/obtain/`, () => HttpResponse.json({ detail: "throttled" }, { status: 429 })));
    expect((await login(post("/api/auth/login", { email: "a@b.co", password: "pw" }))).status).toBe(429);
  });

  it("refuses a request from another origin", async () => {
    const res = await login(post("/api/auth/login", { email: "a@b.co", password: "pw" }, { origin: "https://evil.example" }));
    expect(res.status).toBe(403);
  });

  it("refuses a request with no origin", async () => {
    const req = new NextRequest(`${SITE}/api/auth/login`, { method: "POST", headers: { host: "localhost:3000" }, body: "{}" });
    expect((await login(req)).status).toBe(403);
  });
});

describe("POST /api/auth/logout", () => {
  it("revokes the refresh token and clears both cookies", async () => {
    let revoked: unknown;
    server.use(
      http.post(`${API}/auth/logout/`, async ({ request }) => {
        revoked = await request.json();
        return new HttpResponse(null, { status: 205 });
      }),
    );
    const res = await logout(post("/api/auth/logout", {}, { cookie: "dr_access=ACCESS; dr_refresh=REFRESH" }));
    expect(revoked).toEqual({ refresh: "REFRESH" });
    expect(res.cookies.get("dr_access")?.maxAge).toBe(0);
    expect(res.cookies.get("dr_refresh")?.maxAge).toBe(0);
  });

  it("still ends the local session if the backend is down", async () => {
    server.use(http.post(`${API}/auth/logout/`, () => HttpResponse.error()));
    const res = await logout(post("/api/auth/logout", {}, { cookie: "dr_access=A; dr_refresh=R" }));
    expect(res.status).toBe(200);
    expect(res.cookies.get("dr_access")?.maxAge).toBe(0);
  });
});

describe("GET /api/auth/refresh", () => {
  const get = (qs: string, cookie?: string) => new NextRequest(`${SITE}/api/auth/refresh${qs}`, { headers: cookie ? { cookie } : {} });

  it("renews the session and returns to the page", async () => {
    server.use(http.post(`${API}/token/refresh/`, () => HttpResponse.json({ access: "NEW", refresh: "NEWR" })));
    const res = await refresh(get("?next=%2Faccount", "dr_refresh=OLD"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(`${SITE}/account?refreshed=1`);
    expect(res.cookies.get("dr_access")?.value).toBe("NEW");
    expect(res.cookies.get("dr_refresh")?.value).toBe("NEWR");
    // Lets gated pages tell "just renewed" from "needs renewing" so they cannot loop.
    expect(res.cookies.get("dr_refreshed")?.value).toBe("1");
  });

  it("sends visitors to sign in when the refresh token is rejected", async () => {
    server.use(http.post(`${API}/token/refresh/`, () => HttpResponse.json({ detail: "bad" }, { status: 401 })));
    const res = await refresh(get("?next=%2Faccount", "dr_refresh=OLD"));
    expect(res.headers.get("location")).toBe(`${SITE}/sign-in?next=%2Faccount`);
    expect(res.cookies.get("dr_refresh")?.maxAge).toBe(0);
  });

  it("sends visitors with no refresh cookie to sign in", async () => {
    const res = await refresh(get("?next=%2Faccount"));
    expect(res.headers.get("location")).toBe(`${SITE}/sign-in?next=%2Faccount`);
  });

  it("never redirects off-site", async () => {
    server.use(http.post(`${API}/token/refresh/`, () => HttpResponse.json({ access: "NEW" })));
    const res = await refresh(get("?next=https%3A%2F%2Fevil.example", "dr_refresh=OLD"));
    expect(new URL(res.headers.get("location")!).host).toBe("localhost:3000");
  });

  describe("behind a proxy that hands the app a private address", () => {
    afterEach(() => vi.unstubAllEnvs());
    const internal = (qs: string, cookie?: string) => new NextRequest(`http://localhost:3016/api/auth/refresh${qs}`, { headers: cookie ? { cookie } : {} });

    it("redirects on the public site address, both after renewing and to sign in", async () => {
      vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://daysrate.com");
      server.use(http.post(`${API}/token/refresh/`, () => HttpResponse.json({ access: "NEW", refresh: "NEWR" })));
      expect((await refresh(internal("?next=%2Faccount", "dr_refresh=OLD"))).headers.get("location")).toBe("https://daysrate.com/account?refreshed=1");
      expect((await refresh(internal("?next=%2Faccount"))).headers.get("location")).toBe("https://daysrate.com/sign-in?next=%2Faccount");
    });

    it("keeps the www host the visitor used, and ignores any other forwarded host", async () => {
      vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://daysrate.com");
      const via = (host: string) => new NextRequest("http://localhost:3016/api/auth/refresh?next=%2Faccount", { headers: { "x-forwarded-host": host } });
      expect((await refresh(via("www.daysrate.com"))).headers.get("location")).toBe("https://www.daysrate.com/sign-in?next=%2Faccount");
      expect((await refresh(via("evil.example"))).headers.get("location")).toBe("https://daysrate.com/sign-in?next=%2Faccount");
      expect((await refresh(via("www.daysrate.com, evil.example"))).headers.get("location")).toBe("https://daysrate.com/sign-in?next=%2Faccount");
    });
  });
});

describe("POST /api/account/password", () => {
  it("needs a session", async () => {
    expect((await changePassword(post("/api/account/password", { current_password: "a", new_password: "b" }))).status).toBe(401);
  });

  it("ends the session after the backend accepts the change", async () => {
    server.use(http.post(`${API}/me/password/`, () => HttpResponse.json({ status: "changed" })));
    const res = await changePassword(post("/api/account/password", { current_password: "old", new_password: "N3w-passw0rd!" }, { cookie: "dr_access=ACCESS" }));
    expect(res.status).toBe(200);
    expect(res.cookies.get("dr_access")?.maxAge).toBe(0);
  });

  it("returns the backend's field errors and keeps the session", async () => {
    server.use(http.post(`${API}/me/password/`, () => HttpResponse.json({ current_password: ["Your current password is incorrect."] }, { status: 400 })));
    const res = await changePassword(post("/api/account/password", { current_password: "x", new_password: "N3w-passw0rd!" }, { cookie: "dr_access=ACCESS" }));
    expect(res.status).toBe(400);
    expect((await res.json()).current_password[0]).toMatch(/incorrect/);
    expect(res.cookies.get("dr_access")).toBeUndefined();
  });
});
