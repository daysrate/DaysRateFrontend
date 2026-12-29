import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { server } from "@/test/server";
import { renderWithQuery } from "@/test/render";
import type { PartnerApplied, PartnerNotApplied, Performance } from "@/lib/portal/partner";
import { Partner } from "./partner";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/portal/7/partner" }));

const API = "http://localhost:3000/api/portal/institutions/7";
const inst = { id: 7, name: "Acme FX Ltd", status: "VERIFIED" };
const STAGES = ["APPLICATION_SUBMITTED", "UNDER_REVIEW", "VERIFICATION_PENDING", "APPROVED", "AGREEMENT_PENDING", "INTEGRATION_PENDING", "INTEGRATION_TESTING", "INTEGRATION_VERIFIED", "LIVE", "SUSPENDED"].map((key) => ({ key, label: key.charAt(0) + key.slice(1).toLowerCase().replaceAll("_", " ") }));

const applied = (over: Partial<PartnerApplied> = {}): PartnerApplied => ({
  applied: true, institution: inst, stage: "UNDER_REVIEW", stage_label: "Under review", resume_stage: "", status_note: "", interest: "CPA",
  stage_changed_at: "2026-12-01T00:00:00Z", stages: STAGES as PartnerApplied["stages"],
  history: [{ from: "APPLICATION_SUBMITTED", to: "UNDER_REVIEW", reason: "Looking at it", at: "2026-12-02T00:00:00Z" }],
  checks: [
    { key: "institution_verified", label: "The institution is verified", met: true, detail: "Status: Verified." },
    { key: "agreement_in_force", label: "A signed agreement is in force", met: false, detail: "No agreement is recorded." },
  ],
  live_conditions_unmet: [], partnerships: [], integrations: [], health: [], ...over,
});
const perf: Performance = { period: { from: "2026-12-01", to: "2026-12-22" }, referrals: { total: 0, online: 0, branch: 0, followed: 0, by_channel: {} }, conversions: { total: 0, matched: 0, live_matched: 0, by_status: {}, by_source: {}, conversion_rate_percent: null }, daily: [] };

function backend(state: PartnerApplied | PartnerNotApplied, opts: { performance?: Performance | "denied"; messages?: unknown[] } = {}) {
  server.use(
    http.get(`${API}/partner`, () => HttpResponse.json(state)),
    http.get(`${API}/partner/messages`, () => HttpResponse.json(opts.messages ?? [])),
    http.get(`${API}/affiliate-dashboard`, () => (opts.performance === "denied" ? HttpResponse.json({ detail: "Your plan doesn't include partner analytics." }, { status: 403 }) : HttpResponse.json(opts.performance ?? perf))),
  );
}

describe("before applying", () => {
  const notApplied: PartnerNotApplied = { applied: false, institution: inst, interests: [{ key: "CPA", label: "CPA partner" }] };

  it("says applying is not approval, and shows nothing as live", async () => {
    backend(notApplied);
    renderWithQuery(<Partner id={7} />);
    expect(await screen.findByText(/Applying is not approval/)).toBeInTheDocument();
    expect(screen.queryByText("Where you are")).not.toBeInTheDocument();
  });

  it("sends the application with what was chosen", async () => {
    backend(notApplied);
    let body: unknown;
    server.use(http.post(`${API}/partner/apply`, async ({ request }) => ((body = await request.json()), HttpResponse.json(applied(), { status: 201 }))));
    const user = userEvent.setup();
    renderWithQuery(<Partner id={7} />);
    await user.selectOptions(await screen.findByLabelText(/What are you interested in/), "CPA");
    await user.type(screen.getByLabelText(/Anything we should know/), "Hello");
    await user.click(screen.getByRole("button", { name: "Submit application" }));
    await waitFor(() => expect(body).toEqual({ interest: "CPA", message: "Hello" }));
  });

  it("shows the backend's refusal", async () => {
    backend(notApplied);
    server.use(http.post(`${API}/partner/apply`, () => HttpResponse.json({ detail: "A suspended institution can't apply." }, { status: 409 })));
    const user = userEvent.setup();
    renderWithQuery(<Partner id={7} />);
    await user.click(await screen.findByRole("button", { name: "Submit application" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("can't apply");
  });
});

describe("after applying", () => {
  it("marks earlier stages done, the current one current, and later ones not yet", async () => {
    backend(applied({ stage: "AGREEMENT_PENDING", stage_label: "Agreement pending" }));
    renderWithQuery(<Partner id={7} />);
    const list = await screen.findByRole("list", { name: "Partner stages" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(9);
    expect(items[0]).toHaveTextContent("Done");
    expect(items[4]).toHaveAttribute("aria-current", "step");
    expect(items[8]).toHaveTextContent("Not yet");
    expect(screen.getByText(/Waiting for a signed agreement/)).toBeInTheDocument();
  });

  it("shows conditions as met or not yet, from the server", async () => {
    backend(applied());
    renderWithQuery(<Partner id={7} />);
    const row = (await screen.findByText(/A signed agreement is in force/)).closest("li")!;
    expect(within(row).getByText("Not yet")).toBeInTheDocument();
    expect(within(screen.getByText(/The institution is verified/).closest("li")!).getByText("Met")).toBeInTheDocument();
  });

  it("doesn't call credentials met when none are needed", async () => {
    backend(applied({ checks: [{ key: "credentials_configured", label: "Credentials the integration needs are configured", met: true, applicable: false, detail: "No integration here needs a shared secret." }] }));
    renderWithQuery(<Partner id={7} />);
    const row = (await screen.findByText(/Credentials the integration needs/)).closest("li")!;
    expect(within(row).getByText("Not needed yet")).toBeInTheDocument();
    expect(within(row).queryByText("Met")).not.toBeInTheDocument();
  });

  it("shows a suspension with its reason and where it returns to", async () => {
    backend(applied({ stage: "SUSPENDED", stage_label: "Suspended", resume_stage: "INTEGRATION_TESTING", status_note: "Complaint under review" }));
    renderWithQuery(<Partner id={7} />);
    expect(await screen.findByText(/suspended: Complaint under review/)).toBeInTheDocument();
    expect(screen.getByText(/can only return there/)).toBeInTheDocument();
    expect(screen.getByText("Suspended here")).toBeInTheDocument();
    expect(screen.queryByText("Current")).not.toBeInTheDocument();
  });

  it("warns a live partner whose conditions stopped holding", async () => {
    backend(applied({ stage: "LIVE", stage_label: "Live", live_conditions_unmet: ["A signed agreement is in force"] }));
    renderWithQuery(<Partner id={7} />);
    expect(await screen.findByText(/no longer hold: A signed agreement is in force/)).toBeInTheDocument();
  });

  it("lists agreements without terms when none are shared", async () => {
    backend(applied({ partnerships: [{ id: 1, partnership_type: "CPA", agreement_reference: "AGR-9", starts_on: "2026-01-01", ends_on: null, status: "ACTIVE", terms: null }] }));
    renderWithQuery(<Partner id={7} />);
    expect(await screen.findByText("AGR-9")).toBeInTheDocument();
    expect(screen.queryByText(/commission/i)).not.toBeInTheDocument();
  });

  it("shows credential state as configured or not, and never asks for a secret", async () => {
    backend(applied({ integrations: [
      { id: 1, name: "Webhook", method: "AFFILIATE_URL", method_label: "A. Approved affiliate URL", status: "APPROVED", destination_host: "www.acme.example", secret_configured: false, needs_secret: true, webhook_url: "http://x/api/v1/partners/webhooks/acme/", readiness: { ready: false, reason: "Credentials missing", needs: ["credentials"] }, approved_at: null, in_use: false },
    ] }));
    renderWithQuery(<Partner id={7} />);
    expect(await screen.findByText("Not configured yet")).toBeInTheDocument();
    expect(screen.getByText(/Not ready: Credentials missing/)).toBeInTheDocument();
    expect(screen.getByText(/never entered or shown on this site/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/secret|api key|password/i)).not.toBeInTheDocument();
  });

  it("says an approved integration is not in use until the partner reaches Integration verified", async () => {
    const base = { id: 1, name: "Link", method: "AFFILIATE_URL", method_label: "A", status: "APPROVED", destination_host: "", secret_configured: false, needs_secret: false, webhook_url: "", readiness: { ready: true, reason: "", needs: [] }, approved_at: null };
    backend(applied({ integrations: [{ ...base, in_use: false }] }));
    const first = renderWithQuery(<Partner id={7} />);
    expect(await screen.findByText("Not in use")).toBeInTheDocument();
    first.unmount();
    backend(applied({ integrations: [{ ...base, in_use: true }] }));
    renderWithQuery(<Partner id={7} />);
    expect(await screen.findByText("Ready to use.")).toBeInTheDocument();
    expect(screen.queryByText("Not in use")).not.toBeInTheDocument();
  });

  it("points to manual rate submission when no integration exists", async () => {
    backend(applied());
    renderWithQuery(<Partner id={7} />);
    expect(await screen.findByRole("link", { name: "Rates tab" })).toHaveAttribute("href", "/portal/7/rates");
  });

  it("reports freshness as recorded, and says so when nothing exists", async () => {
    backend(applied());
    renderWithQuery(<Partner id={7} />);
    expect(await screen.findByText(/nothing to report/)).toBeInTheDocument();
  });

  it("reports a stale source and its failures exactly", async () => {
    backend(applied({ health: [{ id: 1, name: "Acme (manual)", type: "Authorised manual submission", method: "Manual form", status: "ACTIVE", reliability: "DEGRADED", last_success_at: null, last_failure_at: "2026-12-20T10:00:00Z", last_failure_reason: "HTTP 500", consecutive_failures: 4, latest_rate_at: "2026-12-19T10:00:00Z", staleness_threshold_seconds: 7200, fresh: false, quotations_30d: { CURRENT: 2, STALE: 5 }, recent_runs: [] }] }));
    renderWithQuery(<Partner id={7} />);
    expect(await screen.findByText(/stale \(older than 2 h\)/)).toBeInTheDocument();
    expect(screen.getByText(/HTTP 500/)).toBeInTheDocument();
    expect(screen.getByText(/Failures in a row: 4/)).toBeInTheDocument();
    expect(screen.getByText(/Last success: never/)).toBeInTheDocument();
  });

  it("says freshness is unknown when no rate was ever received", async () => {
    backend(applied({ health: [{ id: 1, name: "Src", type: "t", method: "m", status: "ACTIVE", reliability: "RELIABLE", last_success_at: null, last_failure_at: null, last_failure_reason: "", consecutive_failures: 0, latest_rate_at: null, staleness_threshold_seconds: 7200, fresh: null, quotations_30d: {}, recent_runs: [] }] }));
    renderWithQuery(<Partner id={7} />);
    expect(await screen.findByText(/none received — freshness unknown/)).toBeInTheDocument();
  });

  it("never shows a missing conversion rate as zero", async () => {
    backend(applied());
    renderWithQuery(<Partner id={7} />);
    expect(await screen.findByText("not enough data")).toBeInTheDocument();
    expect(screen.getByText(/No referrals in this period/)).toBeInTheDocument();
  });

  it("explains when the plan doesn't include analytics instead of failing", async () => {
    backend(applied(), { performance: "denied" });
    renderWithQuery(<Partner id={7} />);
    expect(await screen.findByText(/plan doesn't include partner analytics/)).toBeInTheDocument();
    expect(screen.getByText("Where you are")).toBeInTheDocument();
  });

  it("sends a support message and refuses an empty one", async () => {
    backend(applied(), { messages: [{ id: 1, from_staff: true, body: "Welcome aboard", at: "2026-12-02T00:00:00Z", author: "Days Rate" }] });
    let body: unknown;
    server.use(http.post(`${API}/partner/messages`, async ({ request }) => ((body = await request.json()), HttpResponse.json({}, { status: 201 }))));
    const user = userEvent.setup();
    renderWithQuery(<Partner id={7} />);
    expect(await screen.findByText("Welcome aboard")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByText("Write a message first.")).toBeInTheDocument();
    expect(body).toBeUndefined();
    await user.type(screen.getByLabelText("Message"), "Where is my agreement?");
    await user.click(screen.getByRole("button", { name: "Send message" }));
    await waitFor(() => expect(body).toEqual({ body: "Where is my agreement?" }));
  });

  it("shows a 404 as not found", async () => {
    server.use(http.get(`${API}/partner`, () => HttpResponse.json({ detail: "Not found." }, { status: 404 })));
    renderWithQuery(<Partner id={7} />);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });
});
