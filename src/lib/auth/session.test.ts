// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { isSameOrigin, safeNext, userIdFromAccessToken } from "./session";

const jwt = (payload: object) => `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.s`;

describe("safeNext", () => {
  it("keeps same-site paths", () => expect(safeNext("/account?x=1")).toBe("/account?x=1"));
  it.each(["https://evil.example", "//evil.example", "/\\evil", "/\t/evil.example", "/\n/evil.example", "javascript:alert(1)", "", null, undefined])("rejects %s", (v) => {
    expect(safeNext(v as string | null | undefined)).toBe("/account");
  });
});

describe("userIdFromAccessToken", () => {
  it("reads a numeric user id", () => expect(userIdFromAccessToken(jwt({ user_id: 7, exp: Date.now() / 1000 + 60 }))).toBe(7));
  it("reads the string user id simplejwt actually issues", () => expect(userIdFromAccessToken(jwt({ user_id: "12", exp: Date.now() / 1000 + 60 }))).toBe(12));
  it.each(["abc", "1; DROP", "../1", "-3", "0", ""])("rejects user id %j", (user_id) => {
    expect(userIdFromAccessToken(jwt({ user_id, exp: Date.now() / 1000 + 60 }))).toBeNull();
  });
  it("treats an expired token as no user", () => expect(userIdFromAccessToken(jwt({ user_id: 7, exp: Date.now() / 1000 - 60 }))).toBeNull());
  it("treats garbage as no user", () => expect(userIdFromAccessToken("garbage")).toBeNull());
});

function req(headers: Record<string, string>) {
  return new NextRequest("http://127.0.0.1:3016/api/quote", { method: "POST", headers });
}

describe("isSameOrigin", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("accepts a request whose Origin matches the Host", () => {
    expect(isSameOrigin(req({ origin: "http://localhost:3000", host: "localhost:3000" }))).toBe(true);
  });

  it("accepts the configured public site behind a proxy that rewrites Host", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://daysrate.com");
    expect(isSameOrigin(req({ origin: "https://daysrate.com", host: "127.0.0.1:3016" }))).toBe(true);
  });

  it("accepts the www address of the configured site too", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://daysrate.com");
    expect(isSameOrigin(req({ origin: "https://www.daysrate.com", host: "127.0.0.1:3016" }))).toBe(true);
    expect(isSameOrigin(req({ origin: "https://evil.daysrate.com", host: "127.0.0.1:3016" }))).toBe(false);
    expect(isSameOrigin(req({ origin: "https://www.daysrate.com.evil.example", host: "127.0.0.1:3016" }))).toBe(false);
  });

  it("refuses another site, a missing Origin, and http when the site is https", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://daysrate.com");
    expect(isSameOrigin(req({ origin: "https://evil.example", host: "127.0.0.1:3016" }))).toBe(false);
    expect(isSameOrigin(req({ host: "127.0.0.1:3016" }))).toBe(false);
    expect(isSameOrigin(req({ origin: "http://daysrate.com", host: "127.0.0.1:3016" }))).toBe(false);
  });

  it("refuses a mismatched Origin when no site is configured", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(isSameOrigin(req({ origin: "https://daysrate.com", host: "127.0.0.1:3016" }))).toBe(false);
  });
});
