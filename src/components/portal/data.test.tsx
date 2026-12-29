import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { server } from "@/test/server";
import { renderWithQuery } from "@/test/render";
import type { DataExportRow, DataKey, Grant } from "@/lib/portal/data";
import { Data } from "./data";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/portal/7/data" }));

const API = "http://localhost:3000/api/portal/institutions/7/data-products";
const grant = (over: Partial<Grant> = {}): Grant => ({
  code: "pair-history", name: "Pair history", description: "Daily figures.", dataset: "PAIR_HISTORY", access_from: "licence", api_access: true, export_access: true,
  history_days: 90, pairs: ["USD/NGN"], countries: [], rate_types: [], ends_on: null, requests: { used: 3, limit: 100 }, exports: { used: 1, limit: null }, ...over,
});
const key = (over: Partial<DataKey> = {}): DataKey => ({ id: 1, name: "Reporting", prefix: "dr_abc", created_at: "2026-12-01T00:00:00Z", expires_at: null, revoked_at: null, last_used_at: null, ...over });
const exp = (over: Partial<DataExportRow> = {}): DataExportRow => ({ id: "11111111-1111-1111-1111-111111111111", product: "pair-history", file_type: "csv", params: {}, status: "READY", rows: 30, sha256: "x", created_at: "2026-12-20T00:00:00Z", expires_at: "2099-01-01T00:00:00Z", ...over });

function backend(grants: Grant[], keys: DataKey[] = [], exports: DataExportRow[] = []) {
  server.use(
    http.get(API, () => HttpResponse.json(grants)),
    http.get(`${API}/keys`, () => HttpResponse.json(keys)),
    http.get(`${API}/exports`, () => HttpResponse.json(exports)),
  );
}

describe("without access", () => {
  it("says nothing is licensed automatically and offers no keys or exports", async () => {
    backend([]);
    renderWithQuery(<Data id={7} />);
    expect(await screen.findByText(/does not have access to any data product/)).toBeInTheDocument();
    expect(screen.getByText(/a catalogue listing is not a licence/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "API keys" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Exports" })).toBeNull();
    expect(screen.getByRole("link", { name: "data page" })).toHaveAttribute("href", "/data");
  });

  it("shows the server's message when the institution can't be read", async () => {
    server.use(http.get(API, () => HttpResponse.json({ detail: "Not found." }, { status: 404 })));
    renderWithQuery(<Data id={7} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Not found.");
  });
});

describe("with a licence", () => {
  it("shows the limits and how the access arises, and only the tools the licence includes", async () => {
    backend([grant({ api_access: false, export_access: true, access_from: "plan" })]);
    renderWithQuery(<Data id={7} />);
    expect(await screen.findByText("Included in your plan")).toBeInTheDocument();
    expect(screen.getByText("Not included")).toBeInTheDocument();
    expect(screen.getByText("Last 90 days")).toBeInTheDocument();
    expect(screen.getByText("USD/NGN")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "API keys" })).toBeNull();
    expect(await screen.findByRole("heading", { name: "Exports" })).toBeInTheDocument();
  });

  it("shows a new key once, with a warning, and not on the list afterwards", async () => {
    const user = userEvent.setup();
    backend([grant()], [key()]);
    server.use(http.post(`${API}/keys`, async () => HttpResponse.json({ ...key({ id: 2, name: "Ops", prefix: "dr_new" }), key: "dr_new_SECRETVALUE" }, { status: 201 })));
    renderWithQuery(<Data id={7} />);
    await user.type(await screen.findByLabelText("Name for the new key"), "Ops");
    await user.click(screen.getByRole("button", { name: "Create key" }));
    expect(await screen.findByText("dr_new_SECRETVALUE")).toBeInTheDocument();
    expect(screen.getByText(/shown once and cannot be shown again/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "I have stored it" }));
    expect(screen.queryByText("dr_new_SECRETVALUE")).toBeNull();
  });

  it("revokes a key and shows the refusal when a manager tries", async () => {
    const user = userEvent.setup();
    backend([grant()], [key()]);
    server.use(http.post(`${API}/keys/1/revoke`, () => HttpResponse.json({ detail: "Only an Owner can change the subscription." }, { status: 403 })));
    renderWithQuery(<Data id={7} />);
    await user.click(await screen.findByRole("button", { name: "Revoke Reporting" }));
    expect(screen.getByRole("dialog", { name: "Revoke Reporting?" })).toHaveAccessibleDescription(/can't be undone/);
    await user.click(screen.getByRole("button", { name: "Revoke key" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Only an Owner");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("marks revoked keys and offers no revoke for them", async () => {
    backend([grant()], [key({ revoked_at: "2026-12-10T00:00:00Z" })]);
    renderWithQuery(<Data id={7} />);
    expect(await screen.findByText(/Revoked/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Revoke Reporting/ })).toBeNull();
  });

  it("requests an export with the pair upper-cased and shows the quota refusal", async () => {
    const user = userEvent.setup();
    backend([grant()]);
    let sent: unknown;
    server.use(http.post(`${API}/exports`, async ({ request }) => ((sent = await request.json()), HttpResponse.json({ detail: "Monthly export limit reached." }, { status: 403 }))));
    renderWithQuery(<Data id={7} />);
    await user.type(await screen.findByLabelText("Currency pair"), "usd/ngn");
    await user.click(screen.getByRole("button", { name: "Request export" }));
    expect(await screen.findByText("Monthly export limit reached.")).toBeInTheDocument();
    expect(sent).toEqual({ product: "pair-history", file_type: "csv", pair: "USD/NGN" });
  });

  it("offers download only for a ready export that has not expired", async () => {
    backend([grant()], [], [exp(), exp({ id: "22222222-2222-2222-2222-222222222222", status: "PENDING" }), exp({ id: "33333333-3333-3333-3333-333333333333", expires_at: "2020-01-01T00:00:00Z" })]);
    renderWithQuery(<Data id={7} />);
    await waitFor(() => expect(screen.getAllByText(/Requested/).length).toBe(3));
    const links = screen.getAllByRole("link", { name: "Download" });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "/api/portal/institutions/7/data-products/exports/11111111-1111-1111-1111-111111111111/download");
  });
});

describe("export form", () => {
  it("asks for a pair when the product needs one, and not for a trend summary", async () => {
    const user = userEvent.setup();
    backend([grant(), grant({ code: "trends", name: "Trends", dataset: "MARKET_TRENDS" })]);
    renderWithQuery(<Data id={7} />);
    const pair = await screen.findByLabelText("Currency pair");
    expect(pair).toBeRequired();
    await user.selectOptions(screen.getByLabelText("Product"), "trends");
    expect(screen.getByLabelText("Currency pair (optional)")).not.toBeRequired();
  });
});
