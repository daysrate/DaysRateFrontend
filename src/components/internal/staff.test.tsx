import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { server } from "@/test/server";
import { renderWithQuery } from "@/test/render";
import type { StaffRoles, VerificationCase } from "@/lib/internal/types";
import { DataRightsPanel, Dashboard, QualityAlerts } from "./analyst";
import { ComplianceCase, ComplianceQueue } from "./compliance";
import { EditorialItemView, EditorialList } from "./editorial";
import { FinanceDesk } from "./finance";
import { StaffHub } from "./staff-hub";
import { RoleGate } from "./staff-shell";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh: vi.fn() }), usePathname: () => "/internal" }));

const I = "http://localhost:3000/api/internal";
const none: StaffRoles = { platform_admin: false, compliance: false, finance: false, content_author: false, content_editor: false, market_analyst: false, any: false };
const asRoles = (over: Partial<StaffRoles>) => {
  const roles = { ...none, ...over, any: true };
  server.use(http.get(`${I}/me/staff-roles`, () => HttpResponse.json(roles)));
};

beforeEach(() => push.mockReset());

describe("staff hub and role gate", () => {
  it("says there is nothing here for a person with no staff role", async () => {
    server.use(http.get(`${I}/me/staff-roles`, () => HttpResponse.json(none)));
    renderWithQuery(<StaffHub />);
    expect(await screen.findByText(/no staff role/)).toBeInTheDocument();
  });

  it("shows only the areas the roles allow", async () => {
    asRoles({ finance: true });
    renderWithQuery(<StaffHub />);
    expect(await screen.findByRole("link", { name: /Finance/ })).toHaveAttribute("href", "/internal/finance");
    expect(screen.queryByRole("link", { name: /Compliance/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Staff activity/ })).not.toBeInTheDocument();
  });

  it("explains instead of showing an area the role doesn't include", async () => {
    asRoles({ finance: true });
    renderWithQuery(<RoleGate need="compliance"><p>secret desk</p></RoleGate>);
    expect(await screen.findByText(/doesn't include this area/)).toBeInTheDocument();
    expect(screen.queryByText("secret desk")).not.toBeInTheDocument();
  });
});

describe("compliance queue", () => {
  it("lists waiting institutions with a link to the case", async () => {
    server.use(http.get(`${I}/platform-admin/verifications`, () => HttpResponse.json([{ id: 4, institution: 9, institution_name: "Acme FX", institution_status: "PENDING_REVIEW", status: "SUBMITTED", submitted_at: "2026-12-01T10:00:00Z", decided_at: null }])));
    renderWithQuery(<ComplianceQueue />);
    expect(await screen.findByText("Acme FX")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open case for Acme FX" })).toHaveAttribute("href", "/internal/compliance/4");
  });

  it("says when nothing is waiting", async () => {
    server.use(http.get(`${I}/platform-admin/verifications`, () => HttpResponse.json([])));
    renderWithQuery(<ComplianceQueue />);
    expect(await screen.findByText("Nothing is waiting for review.")).toBeInTheDocument();
  });
});

const theCase = (over: Partial<VerificationCase> = {}): VerificationCase => ({
  verification: { id: 4, institution: 9, institution_name: "Acme FX", institution_status: "PENDING_REVIEW", status: "SUBMITTED", submitted_at: "2026-12-01T10:00:00Z", decided_at: null, decision_notes: "", message_to_institution: "" },
  institution: { id: 9, legal_name: "Acme Exchange Ltd", trading_name: "Acme FX", institution_type: "BUREAU_DE_CHANGE", regulator: "CBN", licence_number: "L-1", status: "PENDING_REVIEW", registration_number: "RC123", registered_address: "1 Marina", business_email: "a@acme.test", business_phone: "", website_url: "", description: "" },
  documents: [{ id: 21, institution: 9, document_type: "LICENCE", original_filename: "licence.pdf", size_bytes: 10, status: "PENDING_REVIEW", expires_on: null, created_at: "2026-12-01T09:00:00Z", reviews: [] }],
  credentials: [{ id: 31, credential_type: "LICENCE", issuing_authority: "CBN", licence_number: "L-1", licence_category: "", issue_date: null, expiry_date: null, status: "PENDING" }],
  branches: [{ id: 51, institution: 9, institution_name: "Acme FX", institution_status: "PENDING_REVIEW", name: "Lagos Main", code: "LOS1", address_line1: "1 Marina", city: "Lagos", state_region: "", country_name: "Nigeria", phone: "", email: "", status: "PENDING", is_active: true, services: ["BANK_DEPOSIT"], can_decide: true, created_at: "2026-12-01T09:10:00Z" }],
  trail: [{ action: "institution.status_changed", at: "2026-12-01T09:30:00Z", actor: "owner@acme.test", changes: {} }],
  independent: true,
  ...over,
});
const serveCase = (c: VerificationCase) => server.use(http.get(`${I}/platform-admin/verifications/4/case`, () => HttpResponse.json(c)));

describe("compliance case", () => {
  it("shows the institution, documents with a recorded download link, credentials and trail", async () => {
    serveCase(theCase());
    renderWithQuery(<ComplianceCase id={4} />);
    expect(await screen.findByText("Acme FX")).toBeInTheDocument();
    expect(screen.getByText("RC123")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /licence.pdf/ })).toHaveAttribute("href", "/api/portal/institutions/9/documents/21/download");
    expect(screen.getByText(/institution.status_changed by owner@acme.test/)).toBeInTheDocument();
    expect(screen.getByText(/recorded in the audit log/)).toBeInTheDocument();
  });

  it("won't reject a document without saying why", async () => {
    serveCase(theCase());
    let called = false;
    server.use(http.post(`${I}/platform-admin/documents/21/review`, () => ((called = true), HttpResponse.json({}))));
    const user = userEvent.setup();
    renderWithQuery(<ComplianceCase id={4} />);
    await user.selectOptions(await screen.findByLabelText("Decision for licence.pdf"), "REJECTED");
    await user.click(screen.getByRole("button", { name: "Record review of licence.pdf" }));
    expect(await screen.findByText(/Say why/)).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it("records a document review", async () => {
    serveCase(theCase());
    let body: unknown;
    server.use(http.post(`${I}/platform-admin/documents/21/review`, async ({ request }) => ((body = await request.json()), HttpResponse.json({}))));
    const user = userEvent.setup();
    renderWithQuery(<ComplianceCase id={4} />);
    await user.selectOptions(await screen.findByLabelText("Decision for licence.pdf"), "RESUBMISSION_REQUIRED");
    await user.type(screen.getByLabelText("Comment for licence.pdf"), "Page 2 is cut off");
    await user.click(screen.getByRole("button", { name: "Record review of licence.pdf" }));
    await waitFor(() => expect(body).toEqual({ decision: "RESUBMISSION_REQUIRED", comment: "Page 2 is cut off" }));
  });

  it("verifies a credential", async () => {
    serveCase(theCase());
    let body: unknown;
    server.use(http.post(`${I}/platform-admin/regulatory-credentials/31/review`, async ({ request }) => ((body = await request.json()), HttpResponse.json({}))));
    const user = userEvent.setup();
    renderWithQuery(<ComplianceCase id={4} />);
    await user.click(await screen.findByRole("button", { name: "Verify L-1" }));
    await waitFor(() => expect(body).toEqual({ status: "VERIFIED", notes: "" }));
  });

  it("warns before approving with unreviewed documents and needs a confirmation", async () => {
    serveCase(theCase());
    let called = false;
    server.use(http.post(`${I}/platform-admin/verifications/4/decide`, () => ((called = true), HttpResponse.json({}))));
    const user = userEvent.setup();
    renderWithQuery(<ComplianceCase id={4} />);
    await user.selectOptions(await screen.findByLabelText("Outcome"), "APPROVED");
    expect(screen.getByText(/1 document\(s\) are not approved and 1 credential\(s\) are not verified/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Record decision" }));
    expect(await screen.findByText(/Confirm that you have reviewed/)).toBeInTheDocument();
    expect(called).toBe(false);
    await user.click(screen.getByLabelText(/I have reviewed the documents/));
    await user.click(screen.getByRole("button", { name: "Record decision" }));
    await waitFor(() => expect(called).toBe(true));
    expect(await screen.findByText("Decided.")).toBeInTheDocument();
  });

  it("needs a message when asking for changes, and sends it", async () => {
    serveCase(theCase());
    let body: Record<string, unknown> = {};
    server.use(http.post(`${I}/platform-admin/verifications/4/decide`, async ({ request }) => ((body = (await request.json()) as Record<string, unknown>), HttpResponse.json({}))));
    const user = userEvent.setup();
    renderWithQuery(<ComplianceCase id={4} />);
    await user.click(await screen.findByRole("button", { name: "Record decision" }));
    expect(await screen.findByText(/Write the message the institution will receive/)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Message to the institution/), "Please add your licence");
    await user.type(screen.getByLabelText(/Internal notes/), "Licence missing");
    await user.click(screen.getByRole("button", { name: "Record decision" }));
    await waitFor(() => expect(body).toEqual({ status: "CHANGES_REQUESTED", decision_notes: "Licence missing", message_to_institution: "Please add your licence" }));
  });

  it("gives a reviewer who belongs to the institution no way to decide", async () => {
    serveCase(theCase({ independent: false }));
    renderWithQuery(<ComplianceCase id={4} />);
    expect(await screen.findByText(/You belong to this institution/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Record decision" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Record review of/ })).not.toBeInTheDocument();
  });

  it("is read-only once decided", async () => {
    const c = theCase();
    c.verification.decided_at = "2026-12-02T10:00:00Z";
    serveCase(c);
    renderWithQuery(<ComplianceCase id={4} />);
    expect(await screen.findByText(/This case has been decided/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Record decision" })).not.toBeInTheDocument();
  });

  it("shows the backend's refusal", async () => {
    serveCase(theCase());
    server.use(http.post(`${I}/platform-admin/verifications/4/decide`, () => HttpResponse.json({ detail: "You belong to this institution, so someone else must review it." }, { status: 403 })));
    const user = userEvent.setup();
    renderWithQuery(<ComplianceCase id={4} />);
    await user.type(await screen.findByLabelText(/Message to the institution/), "x");
    await user.click(screen.getByRole("button", { name: "Record decision" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("someone else must review it");
  });
});

const inv = (over = {}) => ({ id: 5, number: "DR-2026-000005", status: "OPEN", description: "Pro", currency: "USD", amount: "100.0000", issued_at: "2026-12-01T00:00:00Z", due_at: "2026-12-08T00:00:00Z", paid_at: null, payment_reference: "", paid_via: "", void_reason: "", institution: 9, institution_name: "Acme FX", ...over });

describe("finance desk", () => {
  beforeEach(() => {
    server.use(http.get(`${I}/platform-admin/commercial/payment-events`, ({ request }) => HttpResponse.json(new URL(request.url).searchParams.get("outcome") === "REVIEW" ? [{ id: 1, provider: "stripe", event_id: "e", kind: "payment.succeeded", invoice_number: "DR-2026-000005", outcome: "REVIEW", detail: "A second payment arrived for a paid invoice; finance must review (refund).", received_at: "2026-12-02T10:00:00Z" }] : [])));
  });

  it("puts payments needing review first, in plain words", async () => {
    server.use(http.get(`${I}/platform-admin/commercial/invoices`, () => HttpResponse.json([])));
    renderWithQuery(<FinanceDesk />);
    expect(await screen.findByText(/second payment arrived/)).toBeInTheDocument();
    expect(screen.getAllByText("Needs review").length).toBeGreaterThanOrEqual(2); // the filter option and the pill
  });

  it("records a payment only with a reference", async () => {
    server.use(http.get(`${I}/platform-admin/commercial/invoices`, () => HttpResponse.json([inv()])));
    let body: unknown;
    server.use(http.post(`${I}/platform-admin/commercial/invoices/5/record-payment`, async ({ request }) => ((body = await request.json()), HttpResponse.json(inv({ status: "PAID" })))));
    const user = userEvent.setup();
    renderWithQuery(<FinanceDesk />);
    await user.click(await screen.findByRole("button", { name: "Record payment for DR-2026-000005" }));
    await user.click(screen.getByRole("button", { name: "Confirm payment received" }));
    expect(await screen.findByText(/Enter the bank or contract reference/)).toBeInTheDocument();
    expect(body).toBeUndefined();
    await user.type(screen.getByLabelText("Payment reference"), "BANK-77");
    await user.click(screen.getByRole("button", { name: "Confirm payment received" }));
    await waitFor(() => expect(body).toEqual({ reference: "BANK-77", via: "bank_transfer" }));
  });

  it("voids with a reason", async () => {
    server.use(http.get(`${I}/platform-admin/commercial/invoices`, () => HttpResponse.json([inv()])));
    let body: unknown;
    server.use(http.post(`${I}/platform-admin/commercial/invoices/5/void`, async ({ request }) => ((body = await request.json()), HttpResponse.json(inv({ status: "VOID" })))));
    const user = userEvent.setup();
    renderWithQuery(<FinanceDesk />);
    await user.click(await screen.findByRole("button", { name: "Void DR-2026-000005" }));
    await user.click(screen.getByRole("button", { name: "Confirm void" }));
    expect(await screen.findByText("Give a reason.")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Reason for voiding"), "Issued in error");
    await user.click(screen.getByRole("button", { name: "Confirm void" }));
    await waitFor(() => expect(body).toEqual({ reason: "Issued in error" }));
  });

  it("shows the backend's refusal for someone without the finance role", async () => {
    server.use(http.get(`${I}/platform-admin/commercial/invoices`, () => HttpResponse.json([inv()])));
    server.use(http.post(`${I}/platform-admin/commercial/invoices/5/record-payment`, () => HttpResponse.json({ detail: "You do not have permission to perform this action." }, { status: 403 })));
    const user = userEvent.setup();
    renderWithQuery(<FinanceDesk />);
    await user.click(await screen.findByRole("button", { name: "Record payment for DR-2026-000005" }));
    await user.type(screen.getByLabelText("Payment reference"), "X");
    await user.click(screen.getByRole("button", { name: "Confirm payment received" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("permission");
  });

  it("offers no actions on paid or void invoices", async () => {
    server.use(http.get(`${I}/platform-admin/commercial/invoices`, () => HttpResponse.json([inv({ status: "PAID", paid_at: "2026-12-03T00:00:00Z", paid_via: "stripe", payment_reference: "pi_1" })])));
    renderWithQuery(<FinanceDesk />);
    expect(await screen.findByText(/paid .* via stripe \(pi_1\)/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Record payment for/ })).not.toBeInTheDocument();
  });
});

const item = (over = {}) => ({ id: 3, title: "How rates work", summary: "A guide", body: "Body text", byline: "Ada", status: "DRAFT", published_at: null, review_note: "", ...over });

describe("editorial", () => {
  it("lists items with their status and filters by status", async () => {
    let seen = "";
    server.use(http.get(`${I}/platform-admin/academy/articles`, ({ request }) => ((seen = new URL(request.url).search), HttpResponse.json({ count: 1, next: null, previous: null, results: [item({ status: "IN_REVIEW", updated_at: "2026-12-01T00:00:00Z" })] }))));
    const user = userEvent.setup();
    renderWithQuery(<EditorialList kind="articles" />);
    expect(await screen.findByRole("link", { name: "How rates work" })).toHaveAttribute("href", "/internal/content/articles/3");
    expect(screen.getAllByText("In review").length).toBeGreaterThanOrEqual(2); // the filter option and the pill
    await user.selectOptions(screen.getByLabelText("Status"), "PUBLISHED");
    await waitFor(() => expect(seen).toContain("status=PUBLISHED"));
  });

  it("checks a new article is complete, then creates it with a slug and opens it", async () => {
    server.use(
      http.get(`${I}/platform-admin/academy/articles`, () => HttpResponse.json([])),
      http.get(`${I}/platform-admin/academy/categories`, () => HttpResponse.json([{ slug: "basics", name: "Basics", is_active: true }])),
    );
    let body: Record<string, unknown> = {};
    server.use(http.post(`${I}/platform-admin/academy/articles`, async ({ request }) => ((body = (await request.json()) as Record<string, unknown>), HttpResponse.json({ id: 12 }, { status: 201 }))));
    const user = userEvent.setup();
    renderWithQuery(<EditorialList kind="articles" />);
    await user.click(await screen.findByRole("button", { name: "New article" }));
    await user.click(screen.getByRole("button", { name: "Create draft" }));
    expect(await screen.findByText(/all needed/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Title"), "Sending money home");
    await user.selectOptions(await screen.findByLabelText("Category").then(async (el) => (await screen.findByRole("option", { name: "Basics" }), el)), "basics");
    await user.type(screen.getByLabelText("Summary"), "A guide");
    await user.type(screen.getByLabelText("Body"), "Text");
    await user.click(screen.getByRole("button", { name: "Create draft" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/internal/content/articles/12"));
    expect(body.slug).toBe("sending-money-home");
    expect(body.category).toBe("basics");
  });

  it("saves edits with only what changed", async () => {
    server.use(http.get(`${I}/platform-admin/academy/articles/3`, () => HttpResponse.json(item())), http.get(`${I}/platform-admin/academy/articles/3/revisions`, () => HttpResponse.json([])));
    let body: unknown;
    server.use(http.patch(`${I}/platform-admin/academy/articles/3`, async ({ request }) => ((body = await request.json()), HttpResponse.json(item()))));
    const user = userEvent.setup();
    renderWithQuery(<EditorialItemView kind="articles" id={3} />);
    const title = await screen.findByLabelText("Title");
    await user.clear(title);
    await user.type(title, "Better title");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(body).toEqual({ title: "Better title" }));
  });

  it("offers the right workflow for each status and submits a draft", async () => {
    server.use(http.get(`${I}/platform-admin/academy/articles/3`, () => HttpResponse.json(item())), http.get(`${I}/platform-admin/academy/articles/3/revisions`, () => HttpResponse.json([])));
    let called = "";
    server.use(http.post(`${I}/platform-admin/academy/articles/3/submit`, () => ((called = "submit"), HttpResponse.json(item({ status: "IN_REVIEW" })))));
    const user = userEvent.setup();
    renderWithQuery(<EditorialItemView kind="articles" id={3} />);
    expect(await screen.findByRole("button", { name: "Submit for review" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Publish now" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Submit for review" }));
    await waitFor(() => expect(called).toBe("submit"));
  });

  it("needs a note to request changes, and a date to schedule", async () => {
    server.use(http.get(`${I}/platform-admin/academy/articles/3`, () => HttpResponse.json(item({ status: "APPROVED" }))), http.get(`${I}/platform-admin/academy/articles/3/revisions`, () => HttpResponse.json([])));
    let hit = false;
    server.use(http.post(`${I}/platform-admin/academy/articles/3/request-changes`, () => ((hit = true), HttpResponse.json(item()))), http.post(`${I}/platform-admin/academy/articles/3/schedule`, () => ((hit = true), HttpResponse.json(item()))));
    const user = userEvent.setup();
    renderWithQuery(<EditorialItemView kind="articles" id={3} />);
    await user.click(await screen.findByRole("button", { name: "Request changes" }));
    expect(await screen.findByText("Say what needs to change.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Schedule" }));
    expect(await screen.findByText("Choose when it should go live.")).toBeInTheDocument();
    expect(hit).toBe(false);
  });

  it("shows the backend's reason, for example publishing your own work", async () => {
    server.use(http.get(`${I}/platform-admin/academy/articles/3`, () => HttpResponse.json(item({ status: "APPROVED" }))), http.get(`${I}/platform-admin/academy/articles/3/revisions`, () => HttpResponse.json([])));
    server.use(http.post(`${I}/platform-admin/academy/articles/3/publish`, () => HttpResponse.json({ code: "own_work", detail: "Someone else has to review and publish your own work." }, { status: 409 })));
    const user = userEvent.setup();
    renderWithQuery(<EditorialItemView kind="articles" id={3} />);
    await user.click(await screen.findByRole("button", { name: "Publish now" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Someone else has to review");
  });

  it("restores an archived item and a revision", async () => {
    server.use(http.get(`${I}/platform-admin/market/reports/3`, () => HttpResponse.json(item({ status: "ARCHIVED" }))), http.get(`${I}/platform-admin/market/reports/3/revisions`, () => HttpResponse.json([{ number: 2, status: "DRAFT", note: "Edited", created_at: "2026-12-01T00:00:00Z" }])));
    let restored = false;
    server.use(http.post(`${I}/platform-admin/market/reports/3/revisions/2/restore`, () => ((restored = true), HttpResponse.json(item()))));
    const user = userEvent.setup();
    renderWithQuery(<EditorialItemView kind="reports" id={3} />);
    expect(await screen.findByRole("button", { name: "Restore as draft" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Restore revision 2" }));
    await waitFor(() => expect(restored).toBe(true));
    expect(screen.getByRole("button", { name: "Refresh figures" })).toBeInTheDocument();
  });
});

describe("market data", () => {
  it("never shows a missing figure as zero", async () => {
    server.use(http.get(`${I}/platform-admin/market/dashboard`, () => HttpResponse.json({
      totals: { quotes_used: 90, quotes_excluded: 10, exclusions: { stale: 10 }, sources: 3, providers: 2, latest_rate_at: null },
      pairs: [{ pair: "USD/NGN", summary: { period_average: null, change_pct: null, days_ok: 0, days_total: 7, providers_max: 0 } }],
      coverage: [], open_alerts: { total: 2, by_kind: {} },
    })));
    renderWithQuery(<Dashboard />);
    expect(await screen.findByText("10% excluded")).toBeInTheDocument();
    expect(screen.getAllByText("not enough data").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("none yet")).toBeInTheDocument();
  });

  it("resolves an alert only with a note", async () => {
    server.use(http.get(`${I}/platform-admin/market/quality-alerts`, () => HttpResponse.json({ results: [{ id: 8, kind: "STALE_SOURCE", source_name: "Acme", pair: "USD/NGN", date: null, detail: "", status: "OPEN", resolution: "", created_at: "2026-12-01T00:00:00Z" }] })));
    let body: unknown;
    server.use(http.post(`${I}/platform-admin/market/quality-alerts/8/resolve`, async ({ request }) => ((body = await request.json()), HttpResponse.json({}))));
    const user = userEvent.setup();
    renderWithQuery(<QualityAlerts />);
    await user.click(await screen.findByRole("button", { name: "Resolve alert 8" }));
    expect(await screen.findByText("Say what was done about it.")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Resolution for alert 8"), "Provider confirmed an outage");
    await user.click(screen.getByRole("button", { name: "Resolve alert 8" }));
    await waitFor(() => expect(body).toEqual({ resolution: "Provider confirmed an outage" }));
  });

  const right = { id: 2, source: 5, source_name: "Acme feed", public_display: true, aggregated_resale: false, raw_resale: false, evidence: "AGR-1", effective_from: "2026-01-01", effective_until: null, revoked_at: null };

  it("lets a platform admin record and revoke rights, and an analyst only read", async () => {
    asRoles({ platform_admin: true, market_analyst: true });
    server.use(http.get(`${I}/platform-admin/market/data-rights`, () => HttpResponse.json({ results: [right] })), http.get(`${I}/platform-admin/market/sources`, () => HttpResponse.json({ sources: [{ source: 5, name: "Acme feed" }] })));
    let revoked = false;
    server.use(http.post(`${I}/platform-admin/market/data-rights/2/revoke`, () => ((revoked = true), HttpResponse.json({}))));
    const user = userEvent.setup();
    const view = renderWithQuery(<DataRightsPanel />);
    expect(await screen.findByText(/Acme feed: public display/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Revoke rights for Acme feed" }));
    await waitFor(() => expect(revoked).toBe(true));
    view.unmount();

    asRoles({ market_analyst: true });
    server.use(http.get(`${I}/platform-admin/market/data-rights`, () => HttpResponse.json({ results: [right] })));
    renderWithQuery(<DataRightsPanel />);
    await screen.findByText(/Acme feed: public display/);
    expect(screen.queryByRole("button", { name: /Revoke/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Only platform administrators record or revoke rights/)).toBeInTheDocument();
  });

  it("says no source is cleared when none are recorded", async () => {
    asRoles({ market_analyst: true });
    server.use(http.get(`${I}/platform-admin/market/data-rights`, () => HttpResponse.json({ results: [] })));
    renderWithQuery(<DataRightsPanel />);
    expect(await screen.findByText(/no source's data is cleared/)).toBeInTheDocument();
  });

  it("checks a rights record is complete before sending it", async () => {
    asRoles({ platform_admin: true, market_analyst: true });
    server.use(http.get(`${I}/platform-admin/market/data-rights`, () => HttpResponse.json({ results: [] })), http.get(`${I}/platform-admin/market/sources`, () => HttpResponse.json({ sources: [{ source: 5, name: "Acme feed" }] })));
    let called = false;
    server.use(http.post(`${I}/platform-admin/market/data-rights`, () => ((called = true), HttpResponse.json({}))));
    const user = userEvent.setup();
    renderWithQuery(<DataRightsPanel />);
    await user.click(await screen.findByRole("button", { name: "Record rights" }));
    expect(await screen.findByText(/give the agreement reference/)).toBeInTheDocument();
    expect(called).toBe(false);
  });
});
