// @vitest-environment node
import { http, HttpResponse } from "msw";
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { server } from "@/test/server";
import { DELETE, GET, POST } from "./[...path]/route";

const API = "http://127.0.0.1:8000/api/v1";
const SITE = "http://localhost:3000";
const ctx = (...path: string[]) => ({ params: Promise.resolve({ path }) });

const req = (path: string, init: { method?: string; cookie?: string; origin?: string | null; body?: BodyInit; headers?: Record<string, string> } = {}) =>
  new NextRequest(`${SITE}/api/portal/${path}`, {
    method: init.method ?? "GET",
    headers: {
      host: "localhost:3000",
      ...(init.origin === null ? {} : { origin: init.origin ?? SITE }),
      ...(init.cookie ? { cookie: init.cookie } : {}),
      ...init.headers,
    },
    body: init.body,
  });

describe("portal proxy", () => {
  it("attaches the bearer token from the cookie and returns the backend body", async () => {
    let auth: string | null = null;
    server.use(
      http.get(`${API}/institutions/me/`, ({ request }) => {
        auth = request.headers.get("authorization");
        return HttpResponse.json([{ id: 1 }]);
      }),
    );
    const res = await GET(req("institutions/me", { cookie: "dr_access=TOKEN" }), ctx("institutions", "me"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([{ id: 1 }]);
    expect(auth).toBe("Bearer TOKEN");
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("never exposes platform-admin or other backend areas", async () => {
    for (const path of [["platform-admin", "institutions"], ["admin"], ["token", "obtain"], ["customers", "1"], ["billing", "plans"]]) {
      const res = await GET(req(path.join("/"), { cookie: "dr_access=TOKEN" }), ctx(...path));
      expect(res.status, path.join("/")).toBe(404);
    }
  });

  it.each([["institutions", ".."], ["institutions", "1%2F..%2Fadmin"], ["institutions", "a b"], ["institutions", "1;x"]])("rejects unsafe path segments %j", async (...path) => {
    const res = await GET(req(path.join("/"), { cookie: "dr_access=TOKEN" }), ctx(...path));
    expect(res.status).toBe(404);
  });

  it("returns session_expired when there is no cookie, without calling the backend", async () => {
    const res = await GET(req("institutions/me"), ctx("institutions", "me"));
    expect(res.status).toBe(401);
    expect((await res.json()).code).toBe("session_expired");
  });

  it("turns a backend 401 into session_expired", async () => {
    server.use(http.get(`${API}/institutions/me/`, () => HttpResponse.json({ detail: "Given token not valid" }, { status: 401 })));
    const res = await GET(req("institutions/me", { cookie: "dr_access=OLD" }), ctx("institutions", "me"));
    expect(res.status).toBe(401);
    expect((await res.json()).code).toBe("session_expired");
  });

  it("refuses state-changing requests from another origin or with none", async () => {
    for (const origin of ["https://evil.example", null]) {
      const res = await POST(req("institutions", { method: "POST", cookie: "dr_access=T", origin, body: "{}", headers: { "content-type": "application/json" } }), ctx("institutions"));
      expect(res.status).toBe(403);
    }
    const del = await DELETE(req("institutions/1/members/2", { method: "DELETE", cookie: "dr_access=T", origin: "https://evil.example" }), ctx("institutions", "1", "members", "2"));
    expect(del.status).toBe(403);
  });

  it("forwards a multipart upload with its boundary intact", async () => {
    let received: FormData | undefined;
    server.use(
      http.post(`${API}/institutions/7/documents/`, async ({ request }) => {
        received = await request.formData();
        return HttpResponse.json({ id: 9 }, { status: 201 });
      }),
    );
    const form = new FormData();
    form.set("document_type", "LICENCE");
    form.set("file", new File(["%PDF-1.4"], "licence.pdf", { type: "application/pdf" }));
    const request = new Request(`${SITE}/api/portal/institutions/7/documents`, { method: "POST", body: form });
    const res = await POST(
      new NextRequest(`${SITE}/api/portal/institutions/7/documents`, {
        method: "POST",
        headers: { host: "localhost:3000", origin: SITE, cookie: "dr_access=T", "content-type": request.headers.get("content-type")! },
        body: await request.arrayBuffer(),
      }),
      ctx("institutions", "7", "documents"),
    );
    expect(res.status).toBe(201);
    expect(received?.get("document_type")).toBe("LICENCE");
    expect((received?.get("file") as File).name).toBe("licence.pdf");
  });

  it("passes backend refusals through unchanged", async () => {
    server.use(http.post(`${API}/institutions/7/verification/submit/`, () => HttpResponse.json({ code: "verification_not_available", detail: "No." }, { status: 409 })));
    const res = await POST(req("institutions/7/verification/submit", { method: "POST", cookie: "dr_access=T", body: "{}", headers: { "content-type": "application/json" } }), ctx("institutions", "7", "verification", "submit"));
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe("verification_not_available");
  });

  it("reports an unreachable backend as 502", async () => {
    server.use(http.get(`${API}/institutions/me/`, () => HttpResponse.error()));
    expect((await GET(req("institutions/me", { cookie: "dr_access=T" }), ctx("institutions", "me"))).status).toBe(502);
  });

  it("streams a downloaded file with its type", async () => {
    server.use(http.get(`${API}/institutions/7/documents/3/download/`, () => new HttpResponse("PDFDATA", { headers: { "content-type": "application/pdf", "content-disposition": 'attachment; filename="a.pdf"' } })));
    const res = await GET(req("institutions/7/documents/3/download", { cookie: "dr_access=T" }), ctx("institutions", "7", "documents", "3", "download"));
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(await res.text()).toBe("PDFDATA");
  });
});
