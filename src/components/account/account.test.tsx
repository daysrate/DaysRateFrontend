import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { renderWithQuery } from "@/test/render";
import { server } from "@/test/server";
import { AccountLists, PhoneCard } from "./account-lists";
import { RateAlerts } from "./rate-alerts";
import type { RateAlert, WatchItem } from "./types";
import { Watchlist } from "./watchlist";

const SITE = "http://localhost:3000";
const API = `${SITE}/api/me`;
const currencies = [
  { code: "USD", name: "US Dollar" },
  { code: "NGN", name: "Nigerian Naira" },
];
const defaults = { send_amount: "1000", send_currency: "USD", receive_currency: "NGN" };
const offer = { provider_name: "Example BDC", net_payout: "1516231.56", exchange_rate: "1526.92", last_updated: new Date().toISOString(), offers_count: 4 };

const watch = (over: Partial<WatchItem> = {}): WatchItem => ({
  id: 1, send_currency: "USD", receive_currency: "NGN", send_amount: "1000.00", created_at: "2026-12-22T10:00:00Z", best_offer: offer, ...over,
});
const alert = (over: Partial<RateAlert> = {}): RateAlert => ({
  id: 5, send_currency: "USD", receive_currency: "NGN", send_amount: "1000.00", target_payout: "1530000.00", is_active: true,
  created_at: "2026-12-22T10:00:00Z", last_checked_at: null, triggered_at: null, triggered_payout: null, triggered_provider: "", best_offer: offer, ...over,
});

describe("Watchlist", () => {
  it("shows the backend's best current payout and links to the full comparison", async () => {
    server.use(http.get(`${API}/watchlist`, () => HttpResponse.json([watch()])));
    renderWithQuery(<Watchlist currencies={currencies} defaults={defaults} />);
    expect(await screen.findByText("1,516,231.56 NGN")).toBeInTheDocument();
    expect(screen.getByText(/Example BDC/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /compare all/i })).toHaveAttribute("href", "/compare?amount=1000.00&from=USD&to=NGN");
  });

  it("says so when no provider has a current rate, rather than showing an old one", async () => {
    server.use(http.get(`${API}/watchlist`, () => HttpResponse.json([watch({ best_offer: null })])));
    renderWithQuery(<Watchlist currencies={currencies} defaults={defaults} />);
    expect(await screen.findByText(/No provider has a current rate/)).toBeInTheDocument();
  });

  it("adds a transfer and shows the backend's limit message", async () => {
    const user = userEvent.setup();
    let sent: unknown;
    server.use(
      http.get(`${API}/watchlist`, () => HttpResponse.json([])),
      http.post(`${API}/watchlist`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ non_field_errors: ["You can watch up to 20 corridors. Remove one first."] }, { status: 400 });
      }),
    );
    renderWithQuery(<Watchlist currencies={currencies} defaults={defaults} />);
    await user.click(await screen.findByRole("button", { name: "Watch a transfer" }));
    await user.clear(screen.getByLabelText("You send"));
    await user.type(screen.getByLabelText("You send"), "2,500");
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(await screen.findByText("You can watch up to 20 corridors. Remove one first.")).toBeInTheDocument();
    expect(sent).toEqual({ send_amount: "2500", send_currency: "USD", receive_currency: "NGN" });
  });

  it("refuses the same currency twice without calling the backend", async () => {
    const user = userEvent.setup();
    server.use(http.get(`${API}/watchlist`, () => HttpResponse.json([])));
    renderWithQuery(<Watchlist currencies={currencies} defaults={{ ...defaults, receive_currency: "USD" }} />);
    await user.click(await screen.findByRole("button", { name: "Watch a transfer" }));
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(screen.getByText("Pick two different currencies.")).toBeInTheDocument();
  });
});

describe("AccountLists", () => {
  it("starts an alert from a watched transfer", async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${API}/watchlist`, () => HttpResponse.json([watch({ send_currency: "NGN", receive_currency: "USD", send_amount: "250.00" })])),
      http.get(`${API}/alerts`, () => HttpResponse.json([])),
      http.post(`${SITE}/api/quote`, () => HttpResponse.json({ pair: null, offers: [] })),
    );
    renderWithQuery(<AccountLists currencies={currencies} defaults={defaults} />);
    await user.click(await screen.findByRole("button", { name: "Set alert" }));
    const form = await screen.findByRole("form", { name: "New rate alert" });
    expect(within(form).getByLabelText("You send")).toHaveValue("250.00");
  });
});

describe("RateAlerts", () => {
  it("offers one-tap targets above the best payout now", async () => {
    const user = userEvent.setup();
    server.use(
      http.get(`${API}/alerts`, () => HttpResponse.json([])),
      http.post(`${SITE}/api/quote`, () => HttpResponse.json({ pair: "USD/NGN", offers: [{ rank: 1, provider_name: "Example BDC", net_payout: "1000000.00" }] })),
    );
    renderWithQuery(<RateAlerts currencies={currencies} defaults={defaults} />);
    await user.click(await screen.findByRole("button", { name: "New alert" }));
    await user.click(await screen.findByRole("button", { name: "+1%" }));
    expect(screen.getByLabelText("Alert me when they get at least")).toHaveValue("1010000.00");
  });

  it("says the active-alert limit before a create is refused", async () => {
    server.use(http.get(`${API}/alerts`, () => HttpResponse.json(Array.from({ length: 20 }, (_, i) => alert({ id: i + 1 })))));
    renderWithQuery(<RateAlerts currencies={currencies} defaults={defaults} />);
    expect(await screen.findByText(/20 active alerts, the most you can have at once/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New alert" })).toBeDisabled();
  });


  it("shows how far the best payout is from the target, exactly", async () => {
    server.use(http.get(`${API}/alerts`, () => HttpResponse.json([alert()])));
    renderWithQuery(<RateAlerts currencies={currencies} defaults={defaults} />);
    expect(await screen.findByText(/13,768.44 NGN to go \(0\.9%\)/)).toBeInTheDocument();
    expect(screen.getByText("Watching")).toBeInTheDocument();
  });

  it("shows a reached alert with what was paid and by whom", async () => {
    server.use(
      http.get(`${API}/alerts`, () =>
        HttpResponse.json([alert({ is_active: false, triggered_at: "2026-12-22T15:21:00Z", triggered_payout: "1516231.56", triggered_provider: "Example BDC" })]),
      ),
    );
    renderWithQuery(<RateAlerts currencies={currencies} defaults={defaults} />);
    const row = (await screen.findByText(/check the live comparison before you send/)).closest("li")!;
    expect(row.querySelector("time")).toHaveAttribute("datetime", "2026-12-22T15:21:00Z");
    expect(within(row).getByText("1,516,231.56 NGN")).toBeInTheDocument();
    expect(within(row).getByText(/with Example BDC/)).toBeInTheDocument();
    expect(within(row).getByRole("button", { name: "Watch again" })).toBeInTheDocument();
  });

  it("says alerts arrive in the mobile app, not by email, and names the connected phone", async () => {
    server.use(
      http.get(`${API}/push-devices`, () =>
        HttpResponse.json([{ platform: "ios", platform_label: "iOS", created_at: "2026-12-01T10:00:00Z", last_seen_at: "2026-12-22T10:00:00Z" }]),
      ),
    );
    renderWithQuery(<PhoneCard />);
    expect(await screen.findByText("iOS phone")).toBeInTheDocument();
    expect(await screen.findByText(/notifications in the Days Rate mobile app/)).toBeInTheDocument();
    expect(screen.getByText(/Email alerts aren.t available yet/)).toBeInTheDocument();
  });

  it("turns an alert off through the backend", async () => {
    const user = userEvent.setup();
    let patched: unknown;
    server.use(
      http.get(`${API}/alerts`, () => HttpResponse.json([alert()])),
      http.patch(`${API}/alerts/5`, async ({ request }) => {
        patched = await request.json();
        return HttpResponse.json(alert({ is_active: false }));
      }),
    );
    renderWithQuery(<RateAlerts currencies={currencies} defaults={defaults} />);
    await user.click(await screen.findByRole("button", { name: "Turn off" }));
    await expect.poll(() => patched).toEqual({ is_active: false });
  });
});
