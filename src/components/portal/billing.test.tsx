import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { server } from "@/test/server";
import { renderWithQuery } from "@/test/render";
import type { AvailablePlan, Invoice, PaymentProvider, Subscription, SubscriptionResponse } from "@/lib/portal/billing";
import { Billing } from "./billing";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/portal/7/billing" }));

const API = "http://localhost:3000/api/portal/institutions/7/billing";

const PLAN: AvailablePlan = {
  code: "pro", name: "Professional", description: "Advanced analytics",
  version: { number: 1, trial_eligible: false, trial_days: 0, grace_days: 7, prices: [{ id: 11, interval: "MONTHLY", currency: "USD", amount: "100.0000" }] },
};
const sub = (over: Partial<Subscription> = {}): Subscription => ({
  id: 1, plan: "pro", plan_name: "Professional", origin: "SELF_SERVICE", status: "ACTIVE", interval: "MONTHLY", amount: "100.0000", currency: "USD",
  trial_ends_at: null, current_period_end: "2027-02-01T00:00:00Z", grace_until: null, cancel_at_period_end: false, pending_plan: null, history: [], ...over,
});
const invoice = (over: Partial<Invoice> = {}): Invoice => ({
  id: 5, number: "DR-2026-000005", status: "OPEN", description: "Professional", currency: "USD", amount: "100.0000", period_end: null,
  issued_at: "2026-12-01T00:00:00Z", due_at: "2026-12-08T00:00:00Z", paid_at: null, payment_reference: "", paid_via: "", void_reason: "", ...over,
});

function backend(opts: { subscription?: Subscription | null; invoices?: Invoice[]; online?: boolean; providers?: PaymentProvider[]; plans?: AvailablePlan[] }) {
  const body: SubscriptionResponse = {
    subscription: opts.subscription ?? null,
    entitlements: { source: "baseline", plan: null, in_grace: false, grace_until: null },
    online_payment_enabled: opts.online ?? false,
    payment_providers: opts.providers ?? [],
  };
  server.use(
    http.get(`${API}/subscription`, () => HttpResponse.json(body)),
    http.get(`${API}/plans`, () => HttpResponse.json(opts.plans ?? [PLAN])),
    http.get(`${API}/invoices`, () => HttpResponse.json(opts.invoices ?? [])),
  );
}

describe("Billing", () => {
  it("says the free plan is enough and lets the owner choose a paid one", async () => {
    backend({});
    let body: unknown;
    server.use(http.post(`${API}/subscription`, async ({ request }) => ((body = await request.json()), HttpResponse.json(sub({ status: "PENDING_PAYMENT" }), { status: 201 }))));
    const user = userEvent.setup();
    renderWithQuery(<Billing id={7} />);
    expect(await screen.findByText(/You're on the free plan/)).toBeInTheDocument();
    expect(screen.getByText(/never holds or moves your customers/)).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: /Choose Professional, monthly/ }));
    const dialog = await screen.findByRole("dialog", { name: /Professional, paid monthly/ });
    await user.click(within(dialog).getByRole("button", { name: "Choose Professional" }));
    await waitFor(() => expect(body).toEqual({ price: 11 }));
    // The notice appears after the plan is re-fetched, which can take a while when the whole suite runs in parallel.
    expect(await screen.findByText(/Subscription created\. It starts once/, undefined, { timeout: 4000 })).toBeInTheDocument();
  });

  it("shows an unpaid subscription as awaiting payment, not as active", async () => {
    backend({ subscription: sub({ status: "PENDING_PAYMENT" }), invoices: [invoice()] });
    renderWithQuery(<Billing id={7} />);
    expect((await screen.findAllByText("Awaiting payment")).length).toBeGreaterThan(0);
    expect(screen.getByText(/Returning from a payment page does not start them by itself/)).toBeInTheDocument();
    expect(screen.queryByText("Active")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Choose a plan" })).not.toBeInTheDocument();
  });

  it("is honest that online payment isn't available when it is off", async () => {
    backend({ subscription: sub({ status: "PENDING_PAYMENT" }), invoices: [invoice()] });
    renderWithQuery(<Billing id={7} />);
    expect(await screen.findByText(/Online payment isn't available yet/)).toBeInTheDocument();
    expect(screen.getByText(/DR-2026-000005: 100.00 USD/)).toBeInTheDocument();
  });

  it("describes payment as confirmed by Days Rate when online payment is on", async () => {
    backend({ subscription: sub({ status: "PENDING_PAYMENT" }), invoices: [invoice()], online: true });
    renderWithQuery(<Billing id={7} />);
    expect(await screen.findByText(/once Days Rate has confirmed the payment/)).toBeInTheDocument();
    expect(screen.queryByText(/Online payment isn't available yet/)).not.toBeInTheDocument();
  });

  it("shows paid-until and cancels at period end", async () => {
    backend({ subscription: sub(), invoices: [invoice({ status: "PAID", paid_at: "2026-12-02T00:00:00Z" })] });
    let called = false;
    server.use(http.post(`${API}/subscription/cancel`, () => ((called = true), HttpResponse.json(sub({ cancel_at_period_end: true })))));
    const user = userEvent.setup();
    renderWithQuery(<Billing id={7} />);
    expect(await screen.findByText("Paid until")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cancel subscription" }));
    await user.click(await screen.findByRole("button", { name: "Yes, cancel it" }));
    await waitFor(() => expect(called).toBe(true));
    expect(await screen.findByText("Cancellation recorded.")).toBeInTheDocument();
  });

  it("offers to keep a subscription that is set to end", async () => {
    backend({ subscription: sub({ cancel_at_period_end: true }) });
    renderWithQuery(<Billing id={7} />);
    expect(await screen.findByRole("button", { name: "Keep my subscription" })).toBeInTheDocument();
    expect(screen.getByText(/won't renew/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Request invoice" })).not.toBeInTheDocument();
  });

  it("keeps features on in grace and says until when", async () => {
    backend({ subscription: sub({ status: "PAST_DUE", grace_until: "2027-02-08T00:00:00Z" }), invoices: [invoice()] });
    renderWithQuery(<Billing id={7} />);
    expect(await screen.findByText("Payment overdue")).toBeInTheDocument();
    expect(screen.getByText("Features stay on until")).toBeInTheDocument();
  });

  it("leaves contract subscriptions to Days Rate", async () => {
    backend({ subscription: sub({ origin: "CONTRACT" }) });
    renderWithQuery(<Billing id={7} />);
    expect(await screen.findByText(/arranged with Days Rate/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel subscription" })).not.toBeInTheDocument();
  });

  it("requests an invoice without claiming it pays anything", async () => {
    backend({ subscription: sub({ status: "PENDING_PAYMENT" }) });
    let called = false;
    server.use(http.post(`${API}/invoices/request`, () => ((called = true), HttpResponse.json(invoice(), { status: 201 }))));
    const user = userEvent.setup();
    renderWithQuery(<Billing id={7} />);
    expect(await screen.findByText(/doesn't pay it or change your plan/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Request invoice" }));
    await waitFor(() => expect(called).toBe(true));
  });

  it("shows the backend's reason when an action is refused", async () => {
    backend({});
    server.use(http.post(`${API}/subscription`, () => HttpResponse.json({ code: "plan_unavailable", detail: "That plan isn't available to this institution." }, { status: 409 })));
    const user = userEvent.setup();
    renderWithQuery(<Billing id={7} />);
    await user.click(await screen.findByRole("button", { name: /Choose Professional/ }));
    await user.click(await screen.findByRole("button", { name: "Choose Professional" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That plan isn't available to this institution.");
  });

  it("lists invoices with their status", async () => {
    backend({ subscription: sub(), invoices: [invoice({ id: 6, number: "DR-2026-000006", status: "PAID", paid_at: "2026-12-03T00:00:00Z" }), invoice({ id: 7, number: "DR-2026-000007", status: "VOID" })] });
    renderWithQuery(<Billing id={7} />);
    expect(await screen.findByText("DR-2026-000006")).toBeInTheDocument();
    expect(screen.getByText("Paid")).toBeInTheDocument();
    expect(screen.getByText("Void")).toBeInTheDocument();
  });

  it("explains a manager can't act when the backend refuses", async () => {
    server.use(http.get(`${API}/subscription`, () => HttpResponse.json({ detail: "You do not have permission to perform this action." }, { status: 403 })),
      http.get(`${API}/plans`, () => HttpResponse.json([])), http.get(`${API}/invoices`, () => HttpResponse.json([])));
    renderWithQuery(<Billing id={7} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/permission/);
  });

  it("offers the configured providers and sends the owner to the provider's page", async () => {
    backend({ subscription: sub({ status: "PENDING_PAYMENT" }), invoices: [invoice()], online: true, providers: ["stripe", "paystack"] });
    let body: unknown;
    server.use(http.post(`${API}/invoices/5/pay`, async ({ request }) => ((body = await request.json()), HttpResponse.json({ url: "https://checkout.example.test/s" }))));
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign, search: "" });
    const user = userEvent.setup();
    renderWithQuery(<Billing id={7} />);
    expect(await screen.findByRole("button", { name: "Pay with Paystack" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Pay by card (Stripe)" }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://checkout.example.test/s"));
    expect(body).toEqual({ provider: "stripe" });
    vi.unstubAllGlobals();
  });

  it("shows no pay buttons when no provider is available", async () => {
    backend({ subscription: sub({ status: "PENDING_PAYMENT" }), invoices: [invoice()], online: true, providers: [] });
    renderWithQuery(<Billing id={7} />);
    await screen.findByText(/DR-2026-000005: 100.00 USD/);
    expect(screen.queryByRole("button", { name: /Pay / })).not.toBeInTheDocument();
  });

  it("returning from the provider's page only says it is waiting; it never shows the plan as active", async () => {
    backend({ subscription: sub({ status: "PENDING_PAYMENT" }), invoices: [invoice()], online: true, providers: ["stripe"] });
    vi.stubGlobal("location", { ...window.location, search: "?payment=returned" });
    renderWithQuery(<Billing id={7} />);
    expect(await screen.findByText(/waiting for the payment provider to confirm/)).toBeInTheDocument();
    expect(screen.queryByText("Active")).not.toBeInTheDocument();
    expect(screen.getByText("Paid features start once Days Rate has confirmed your payment. Returning from a payment page does not start them by itself.")).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("says nothing changed when payment was cancelled at the provider", async () => {
    backend({ subscription: sub({ status: "PENDING_PAYMENT" }), invoices: [invoice()] });
    vi.stubGlobal("location", { ...window.location, search: "?payment=cancelled" });
    renderWithQuery(<Billing id={7} />);
    expect(await screen.findByText(/Payment wasn't completed, so nothing has changed/)).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("shows the backend's message when starting a payment fails", async () => {
    backend({ subscription: sub({ status: "PENDING_PAYMENT" }), invoices: [invoice()], online: true, providers: ["stripe"] });
    server.use(http.post(`${API}/invoices/5/pay`, () => HttpResponse.json({ code: "checkout_failed", detail: "The payment provider couldn't be reached. Try again shortly." }, { status: 502 })));
    const user = userEvent.setup();
    renderWithQuery(<Billing id={7} />);
    await user.click(await screen.findByRole("button", { name: "Pay by card (Stripe)" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn't be reached");
  });
});
