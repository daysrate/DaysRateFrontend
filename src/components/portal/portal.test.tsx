import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { server } from "@/test/server";
import { renderWithQuery } from "@/test/render";
import type { Institution } from "@/lib/portal/types";
import { InstitutionForm } from "./institution-form";
import { InstitutionList } from "./institution-list";
import { Rates } from "./rates";
import { Verification } from "./verification";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }), usePathname: () => "/portal" }));

const SITE = "http://localhost:3000";
const BACKEND = `${SITE}/backend`;

const inst = (over: Partial<Institution> = {}): Institution => ({
  id: 7, public_id: "p", legal_name: "Acme Ltd", trading_name: "Acme", slug: "acme", institution_type: "BUREAU_DE_CHANGE", country: 1,
  regulator: "", licence_number: "", status: "DRAFT", website_url: "", description: "", supported_currencies: [], registration_number: "",
  year_established: null, business_email: "", business_phone: "", registered_address: "", verified_at: null, ...over,
});

beforeEach(() => {
  push.mockReset();
  server.use(
    http.get(`${BACKEND}/countries`, () => HttpResponse.json([{ id: 1, iso_code: "NG", name: "Nigeria", default_currency: "NGN" }])),
    http.get(`${BACKEND}/currencies`, () => HttpResponse.json([{ code: "USD", name: "US Dollar", symbol: "$", minor_units: 2, is_active: true }, { code: "NGN", name: "Naira", symbol: "N", minor_units: 2, is_active: true }])),
  );
});

describe("InstitutionList", () => {
  it("invites a user with no institution to register one", async () => {
    server.use(http.get(`${SITE}/api/portal/institutions/me`, () => HttpResponse.json([])));
    renderWithQuery(<InstitutionList />);
    expect(await screen.findByRole("link", { name: "Register an institution" })).toHaveAttribute("href", "/portal/register");
  });

  it("lists institutions with a plain-language status", async () => {
    server.use(http.get(`${SITE}/api/portal/institutions/me`, () => HttpResponse.json([inst({ status: "ADDITIONAL_INFORMATION_REQUIRED" })])));
    renderWithQuery(<InstitutionList />);
    expect(await screen.findByText("More information needed")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Acme/ })).toHaveAttribute("href", "/portal/7");
  });
});

describe("InstitutionForm", () => {
  it("validates before sending anything", async () => {
    let called = false;
    server.use(http.post(`${SITE}/api/portal/institutions`, () => ((called = true), HttpResponse.json({}))));
    const user = userEvent.setup();
    renderWithQuery(<InstitutionForm />);
    await user.click(screen.getByRole("button", { name: "Register institution" }));
    expect(await screen.findByText("Enter the registered company name")).toBeInTheDocument();
    expect(screen.getByText("Choose the country you're registered in")).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it("registers, generates a slug, and moves on to verification", async () => {
    let body: Record<string, unknown> = {};
    server.use(http.post(`${SITE}/api/portal/institutions`, async ({ request }) => ((body = (await request.json()) as Record<string, unknown>), HttpResponse.json(inst({ id: 42 }), { status: 201 }))));
    const user = userEvent.setup();
    renderWithQuery(<InstitutionForm />);
    await user.type(screen.getByLabelText("Registered company name"), "Acme Exchange Ltd");
    await user.selectOptions(await screen.findByLabelText("Country of registration").then(async (el) => (await screen.findByRole("option", { name: "Nigeria" }), el)), "Nigeria");
    await user.click(screen.getByRole("button", { name: "Register institution" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/portal/42/verification"));
    expect(body.country).toBe(1);
    expect(String(body.slug)).toMatch(/^acme-exchange-ltd-[a-z0-9]{4}$/);
  });

  it("shows the backend's field errors against the field", async () => {
    server.use(http.post(`${SITE}/api/portal/institutions`, () => HttpResponse.json({ website_url: ["Enter a valid URL."] }, { status: 400 })));
    const user = userEvent.setup();
    renderWithQuery(<InstitutionForm />);
    await user.type(screen.getByLabelText("Registered company name"), "Acme");
    await screen.findByRole("option", { name: "Nigeria" });
    await user.selectOptions(screen.getByLabelText("Country of registration"), "Nigeria");
    await user.click(screen.getByRole("button", { name: "Register institution" }));
    expect(await screen.findByText("Enter a valid URL.")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});

describe("Verification", () => {
  const mount = (status: Institution["status"], extra: { docs?: unknown[]; creds?: unknown[] } = {}) => {
    server.use(
      http.get(`${SITE}/api/portal/institutions/7`, () => HttpResponse.json(inst({ status }))),
      http.get(`${SITE}/api/portal/institutions/7/verification`, () => HttpResponse.json({ institution_status: status, status: "CHANGES_REQUESTED", message_to_institution: "Please upload a clearer licence.", submitted_at: null, decided_at: null })),
      http.get(`${SITE}/api/portal/institutions/7/documents`, () => HttpResponse.json(extra.docs ?? [])),
      http.get(`${SITE}/api/portal/institutions/7/regulatory-credentials`, () => HttpResponse.json(extra.creds ?? [])),
    );
    renderWithQuery(<Verification id={7} />);
  };

  it("shows the message from compliance", async () => {
    mount("ADDITIONAL_INFORMATION_REQUIRED");
    expect(await screen.findByText(/Please upload a clearer licence\./)).toBeInTheDocument();
  });

  it("won't offer submission to an institution that is suspended or already in review", async () => {
    mount("SUSPENDED");
    await screen.findByText(/Message from compliance/);
    expect(screen.queryByRole("button", { name: "Submit for verification" })).not.toBeInTheDocument();
  });

  it("disables submission until a licence and a document exist", async () => {
    mount("DRAFT");
    expect(await screen.findByRole("button", { name: "Submit for verification" })).toBeDisabled();
  });

  it("rejects an oversize or wrong-type file before uploading", async () => {
    let uploaded = false;
    server.use(http.post(`${SITE}/api/portal/institutions/7/documents`, () => ((uploaded = true), HttpResponse.json({}))));
    mount("DRAFT");
    const user = userEvent.setup({ applyAccept: false });
    const input = await screen.findByLabelText("File");
    await user.upload(input, new File(["x"], "notes.exe", { type: "application/octet-stream" }));
    await user.click(screen.getByRole("button", { name: "Upload document" }));
    expect(await screen.findByText("Upload a PDF, PNG or JPG file.")).toBeInTheDocument();
    expect(uploaded).toBe(false);
  });
});

describe("Rates", () => {
  const mount = (opts: { instStatus?: Institution["status"]; branches?: unknown[] }) => {
    server.use(
      http.get(`${SITE}/api/portal/institutions/7`, () => HttpResponse.json(inst({ status: opts.instStatus ?? "VERIFIED" }))),
      http.get(`${SITE}/api/portal/institutions/7/branches`, () => HttpResponse.json(opts.branches ?? [])),
      http.get(`${SITE}/api/portal/institutions/7/rates`, () => HttpResponse.json([])),
    );
    renderWithQuery(<Rates id={7} />);
  };

  it("previews the payout, where the rate would rank, and how far it is from the live rate", async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${SITE}/api/portal/institutions/7`, () => HttpResponse.json(inst({ status: "VERIFIED" }))),
      http.get(`${SITE}/api/portal/institutions/7/branches`, () => HttpResponse.json([{ id: 1, name: "HQ", status: "VERIFIED", is_active: true }])),
      http.get(`${SITE}/api/portal/institutions/7/rates`, () =>
        HttpResponse.json([
          { id: 9, pair: "USD/NGN", source_name: "Mine", branch: 1, buy_rate: null, sell_rate: "1526.42", fixed_fee: "3.00", variable_fee_bps: 0,
            delivery_method: "BANK_DEPOSIT", quote_type: "EXECUTABLE", rate_timestamp: "2026-12-22T10:00:00Z", status: "CURRENT", rejection_reason: "" },
        ]),
      ),
      http.get(`${SITE}/backend/rates/current`, () =>
        HttpResponse.json([
          { id: 9, source_name: "Mine", sell_rate: "1526.42", fixed_fee: "3.00", variable_fee_bps: 0 },
          { id: 11, source_name: "Other A", sell_rate: "1524.00", fixed_fee: "22.00", variable_fee_bps: 0 },
          { id: 12, source_name: "Other B", sell_rate: "1530.00", fixed_fee: "0.00", variable_fee_bps: 0 },
        ]),
      ),
    );
    renderWithQuery(<Rates id={7} />);
    await screen.findByRole("option", { name: "HQ" });
    await user.type(screen.getByLabelText(/Sell rate/), "1527.10");
    await user.clear(screen.getByLabelText(/Fixed fee/));
    await user.type(screen.getByLabelText(/Fixed fee/), "3");
    // (1000 − 3) × 1527.10 = 1,522,518.70; Other B pays 1,530,000.00, Other A 1,485,876.00.
    expect(await screen.findByText("1,522,518.70 NGN")).toBeInTheDocument();
    expect(await screen.findByText(/Would rank 2nd of 3 by payout/)).toBeInTheDocument();
    expect(screen.getByText(/0.04% above your live USD → NGN rate/)).toBeInTheDocument();
  });

  it("tells an unverified institution why it can't publish", async () => {
    mount({ instStatus: "PENDING_REVIEW" });
    expect(await screen.findByText(/isn't verified yet/)).toBeInTheDocument();
  });

  it("only offers verified, open branches", async () => {
    mount({ branches: [{ id: 1, name: "Verified HQ", status: "VERIFIED", is_active: true }, { id: 2, name: "Pending Annex", status: "PENDING", is_active: true }] });
    expect(await screen.findByRole("option", { name: "Verified HQ" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Pending Annex" })).not.toBeInTheDocument();
  });

  it("validates a rate and posts the right shape", async () => {
    let body: Record<string, unknown> = {};
    let url = "";
    server.use(http.post(`${SITE}/api/portal/institutions/7/branches/1/rates`, async ({ request }) => ((url = request.url), (body = (await request.json()) as Record<string, unknown>), HttpResponse.json({ id: 1 }, { status: 201 }))));
    mount({ branches: [{ id: 1, name: "Verified HQ", status: "VERIFIED", is_active: true }] });
    const user = userEvent.setup();
    await screen.findByRole("option", { name: "Verified HQ" });
    await user.click(screen.getByRole("button", { name: "Publish rate" }));
    expect(await screen.findByText("Enter a buy rate, a sell rate, or both")).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Sell rate/), "-3");
    await user.click(screen.getByRole("button", { name: "Publish rate" }));
    expect(await screen.findByText("Enter a positive number")).toBeInTheDocument();
    await user.clear(screen.getByLabelText(/Sell rate/));
    await user.type(screen.getByLabelText(/Sell rate/), "1500.5");
    await user.click(screen.getByRole("button", { name: "Publish rate" }));
    expect(await screen.findByText(/Rate submitted/)).toBeInTheDocument();
    expect(body).toMatchObject({ pair_base: "USD", pair_quote: "NGN", sell_rate: "1500.5", buy_rate: null, delivery_method: "BANK_DEPOSIT" });
    expect(url).toContain("/branches/1/rates");
  });

  it("surfaces a backend rejection", async () => {
    server.use(http.post(`${SITE}/api/portal/institutions/7/branches/1/rates`, () => HttpResponse.json({ detail: "Rate moved too far from the market." }, { status: 400 })));
    mount({ branches: [{ id: 1, name: "Verified HQ", status: "VERIFIED", is_active: true }] });
    const user = userEvent.setup();
    await screen.findByRole("option", { name: "Verified HQ" });
    await user.type(screen.getByLabelText(/Sell rate/), "9999");
    await user.click(screen.getByRole("button", { name: "Publish rate" }));
    expect(await screen.findByText("Rate moved too far from the market.")).toBeInTheDocument();
  });
});
