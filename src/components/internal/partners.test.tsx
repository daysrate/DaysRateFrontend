import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { server } from "@/test/server";
import { renderWithQuery } from "@/test/render";
import { PartnerCase, PartnerQueue } from "./partners";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/internal/partners/3" }));

const I = "http://localhost:3000/api/internal";
const roles = (over = {}) => server.use(http.get(`${I}/me/staff-roles`, () => HttpResponse.json({ platform_admin: true, compliance: true, finance: false, content_author: false, content_editor: false, market_analyst: false, any: true, ...over })));
const STAGES = ["APPLICATION_SUBMITTED", "UNDER_REVIEW", "VERIFICATION_PENDING", "APPROVED", "AGREEMENT_PENDING", "INTEGRATION_PENDING", "INTEGRATION_TESTING", "INTEGRATION_VERIFIED", "LIVE", "SUSPENDED"].map((key) => ({ key, label: key.charAt(0) + key.slice(1).toLowerCase().replaceAll("_", " ") }));
const detail = (over = {}) => ({
  id: 3, applied: true, institution: { id: 7, name: "Acme FX Ltd", status: "VERIFIED" }, stage: "UNDER_REVIEW", stage_label: "Under review", resume_stage: "", status_note: "", interest: "CPA",
  stage_changed_at: "2026-12-01T00:00:00Z", stages: STAGES, history: [], checks: [{ key: "institution_verified", label: "The institution is verified", met: true, detail: "" }],
  live_conditions_unmet: [], partnerships: [], integrations: [], health: [], message: "We want in", independent: true, tests: [], messages: [],
  test_kinds: [{ key: "RATE_INGESTION", label: "Rates ingested and validated" }], ...over,
});
const serve = (d: object) => server.use(http.get(`${I}/platform-admin/partners/3`, () => HttpResponse.json(d)));

describe("partner queue", () => {
  it("lists partners with their stage and flags live ones whose conditions failed", async () => {
    server.use(http.get(`${I}/platform-admin/partners`, () => HttpResponse.json([{ id: 3, institution: 7, institution_name: "Acme FX", institution_status: "VERIFIED", stage: "LIVE", stage_label: "Live", interest: "CPA", applied_at: "2026-12-01T00:00:00Z", stage_changed_at: "2026-12-02T00:00:00Z", live_conditions_unmet: ["A signed agreement is in force"] }])));
    renderWithQuery(<PartnerQueue />);
    expect(await screen.findByText("Acme FX")).toBeInTheDocument();
    expect(screen.getByText(/Live conditions no longer hold/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Acme FX" })).toHaveAttribute("href", "/internal/partners/3");
  });

  it("filters by stage", async () => {
    let seen = "";
    server.use(http.get(`${I}/platform-admin/partners`, ({ request }) => ((seen = new URL(request.url).search), HttpResponse.json([]))));
    const user = userEvent.setup();
    renderWithQuery(<PartnerQueue />);
    await user.selectOptions(await screen.findByLabelText("Stage"), "SUSPENDED");
    await waitFor(() => expect(seen).toContain("stage=SUSPENDED"));
    expect(await screen.findByText("No partners at this stage.")).toBeInTheDocument();
  });
});

describe("partner case", () => {
  it("moves one step and shows the server's refusal when evidence is missing", async () => {
    roles();
    serve(detail());
    let body: unknown;
    server.use(http.post(`${I}/platform-admin/partners/3/transition`, async ({ request }) => ((body = await request.json()), HttpResponse.json({ detail: "Not yet: The institution is verified.", code: "conditions_not_met", unmet: ["institution_verified"] }, { status: 409 }))));
    const user = userEvent.setup();
    renderWithQuery(<PartnerCase id={3} />);
    await user.click(await screen.findByRole("button", { name: "Move to Verification pending" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Not yet: The institution is verified.");
    expect(body).toEqual({ to: "VERIFICATION_PENDING", reason: "" });
  });

  it("needs a reason to suspend and sends it", async () => {
    roles();
    serve(detail());
    let body: unknown;
    server.use(http.post(`${I}/platform-admin/partners/3/transition`, async ({ request }) => ((body = await request.json()), HttpResponse.json({}))));
    const user = userEvent.setup();
    renderWithQuery(<PartnerCase id={3} />);
    await user.click(await screen.findByRole("button", { name: "Suspend" }));
    expect(await screen.findByText("Say why the partner is being suspended.")).toBeInTheDocument();
    expect(body).toBeUndefined();
    await user.type(screen.getByLabelText(/Reason/), "Complaint");
    await user.click(screen.getByRole("button", { name: "Suspend" }));
    await waitFor(() => expect(body).toEqual({ to: "SUSPENDED", reason: "Complaint" }));
  });

  it("offers only the way back from a suspension", async () => {
    roles();
    serve(detail({ stage: "SUSPENDED", stage_label: "Suspended", resume_stage: "INTEGRATION_TESTING" }));
    renderWithQuery(<PartnerCase id={3} />);
    expect(await screen.findByRole("button", { name: "Resume at Integration testing" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Suspend" })).not.toBeInTheDocument();
  });

  it("records a test only with evidence, and only while testing", async () => {
    roles();
    serve(detail({ stage: "INTEGRATION_TESTING", stage_label: "Integration testing" }));
    let body: unknown;
    server.use(http.post(`${I}/platform-admin/partners/3/tests`, async ({ request }) => ((body = await request.json()), HttpResponse.json({ id: 1 }, { status: 201 }))));
    const user = userEvent.setup();
    renderWithQuery(<PartnerCase id={3} />);
    await user.click(await screen.findByRole("button", { name: "Record as passed" }));
    expect(await screen.findByText("Describe what was run and what was seen.")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Evidence"), "Ran ingestion; 4 rates accepted.");
    await user.click(screen.getByRole("button", { name: "Record as passed" }));
    await waitFor(() => expect(body).toEqual({ kind: "RATE_INGESTION", passed: true, evidence: "Ran ingestion; 4 rates accepted." }));
  });

  it("shows no test form outside the testing stage", async () => {
    roles();
    serve(detail());
    renderWithQuery(<PartnerCase id={3} />);
    await screen.findByText("Evidence");
    expect(screen.queryByRole("button", { name: "Record as passed" })).not.toBeInTheDocument();
    expect(screen.getByText("No test has been recorded.")).toBeInTheDocument();
  });

  it("gives someone who belongs to the institution no controls", async () => {
    roles();
    serve(detail({ independent: false }));
    renderWithQuery(<PartnerCase id={3} />);
    expect(await screen.findByText(/You belong to this institution/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Move to/ })).not.toBeInTheDocument();
  });

  it("is read-only for finance and compliance", async () => {
    roles({ platform_admin: false, finance: true });
    serve(detail());
    renderWithQuery(<PartnerCase id={3} />);
    expect(await screen.findByText(/Only platform administrators change it/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Move to/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send reply" })).not.toBeInTheDocument();
  });

  it("warns when a live partner no longer meets the conditions", async () => {
    roles();
    serve(detail({ stage: "LIVE", stage_label: "Live", live_conditions_unmet: ["The institution is verified"] }));
    renderWithQuery(<PartnerCase id={3} />);
    expect(await screen.findByText(/Live, but these no longer hold/)).toBeInTheDocument();
  });

  it("replies to a partner", async () => {
    roles();
    serve(detail({ messages: [{ id: 1, from_staff: false, body: "Hello", at: "2026-12-02T00:00:00Z", author: "Ada" }] }));
    let body: unknown;
    server.use(http.post(`${I}/platform-admin/partners/3/messages`, async ({ request }) => ((body = await request.json()), HttpResponse.json({}, { status: 201 }))));
    const user = userEvent.setup();
    renderWithQuery(<PartnerCase id={3} />);
    expect(await screen.findByText("Hello")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Reply"), "Thanks");
    await user.click(screen.getByRole("button", { name: "Send reply" }));
    await waitFor(() => expect(body).toEqual({ body: "Thanks" }));
  });
});
