import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse, type JsonBodyType } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { makeQuery, makeResult } from "@/test/fixtures";
import { renderWithQuery } from "@/test/render";
import { API, server } from "@/test/server";
import { ComparisonResults, describeEmpty } from "./comparison-results";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }), usePathname: () => "/compare" }));

const search = { amount: "1000", from: "USD", to: "NGN", sendCountry: "", receiveCountry: "NG", method: "" as const, sort: "net_payout" as const };

function respondWith(body: JsonBodyType, status = 201) {
  server.use(http.post(`${API}/comparisons/search`, () => HttpResponse.json(body, { status })));
}

describe("ComparisonResults", () => {
  beforeEach(() => replace.mockReset());

  it("sends the search to the backend and renders its ranking", async () => {
    let sent: unknown;
    server.use(
      http.post(`${API}/comparisons/search`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(makeQuery(), { status: 201 });
      }),
    );
    renderWithQuery(<ComparisonResults search={search} />);

    const cards = await screen.findAllByRole("article");
    expect(sent).toEqual({ send_amount: "1000", send_currency: "USD", receive_currency: "NGN", country: "NG", sort_by: "net_payout" });
    expect(within(cards[0]).getByRole("heading", { name: "Alpha BDC" })).toBeInTheDocument();
    expect(within(cards[1]).getByRole("heading", { name: "Beta Remit" })).toBeInTheDocument();
  });

  it("leads with the net payout exactly as the backend calculated it", async () => {
    renderWithQuery(<ComparisonResults search={search} />);
    const [first] = await screen.findAllByRole("article");
    expect(within(first).getByText("1,492,500.00 NGN")).toBeInTheDocument();
    expect(within(first).getByText("Best payout")).toBeInTheDocument();
  });

  it("labels indicative and executable quotes and only badges verified providers", async () => {
    renderWithQuery(<ComparisonResults search={search} />);
    const [first, second] = await screen.findAllByRole("article");
    expect(within(first).getByText("Indicative")).toBeInTheDocument();
    expect(within(first).getByText("Verified")).toBeInTheDocument();
    expect(within(second).getByText("Executable")).toBeInTheDocument();
    expect(within(second).queryByText("Verified")).not.toBeInTheDocument();
  });

  it("shows the fee breakdown and says what the provider didn't report", async () => {
    const user = userEvent.setup();
    renderWithQuery(<ComparisonResults search={search} />);
    const [first] = await screen.findAllByRole("article");
    await user.click(within(first).getByRole("button", { name: /breakdown/i }));
    expect(within(first).getByText("Spread / markup").nextElementSibling).toHaveTextContent("Not reported by provider");
    expect(within(first).getByText("Fixed fee").nextElementSibling).toHaveTextContent("5.00 USD");
  });

  it("marks a quotation expired, disables its handoff and offers a refresh", async () => {
    respondWith(makeQuery({ results: [makeResult({ valid_until: new Date(Date.now() - 1000).toISOString() })] }));
    renderWithQuery(<ComparisonResults search={search} />);
    const [card] = await screen.findAllByRole("article");
    expect(within(card).getByText(/Expired/)).toBeInTheDocument();
    expect(within(card).getByRole("button", { name: /go to alpha bdc/i })).toBeDisabled();
    expect(within(card).queryByText("Best payout")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh results" })).toBeInTheDocument();
  });

  it("filters to verified providers client-side without re-ranking", async () => {
    const user = userEvent.setup();
    renderWithQuery(<ComparisonResults search={search} />);
    await screen.findAllByRole("article");
    await user.click(screen.getByLabelText("Verified providers only"));
    const cards = screen.getAllByRole("article");
    expect(cards).toHaveLength(1);
    expect(within(cards[0]).getByText("#1")).toBeInTheDocument();
  });

  it("filters by delivery method and delivery time on the client", async () => {
    respondWith(
      makeQuery({
        results: [
          makeResult({ delivery_method: "BANK_DEPOSIT", estimated_delivery_minutes: 240 }),
          makeResult({ id: 12, rank: 2, provider_name: "Beta Remit", delivery_method: "MOBILE_WALLET", estimated_delivery_minutes: 5 }),
        ],
      }),
    );
    const user = userEvent.setup();
    renderWithQuery(<ComparisonResults search={search} />);
    await screen.findAllByRole("article");
    await user.click(screen.getByLabelText("Mobile wallet"));
    expect(screen.getAllByRole("article")).toHaveLength(1);
    await user.click(screen.getByLabelText("Mobile wallet"));
    await user.click(screen.getByLabelText("1 hour"));
    const cards = screen.getAllByRole("article");
    expect(cards).toHaveLength(1);
    expect(within(cards[0]).getByRole("heading", { name: "Beta Remit" })).toBeInTheDocument();
  });

  it("says how many providers were left out and why", async () => {
    respondWith(makeQuery({ excluded_summary: { stale: 1, outside_limits: 2 } }));
    const user = userEvent.setup();
    renderWithQuery(<ComparisonResults search={search} />);
    await screen.findAllByRole("article");
    await user.click(screen.getByRole("button", { name: /3 providers left out of this comparison/ }));
    expect(screen.getByText(/amount outside the provider's limits/)).toBeInTheDocument();
  });

  it("asks the backend to re-sort instead of sorting locally", async () => {
    const user = userEvent.setup();
    renderWithQuery(<ComparisonResults search={search} />);
    await screen.findAllByRole("article");
    await user.click(within(screen.getByRole("group", { name: "Sort by" })).getByRole("button", { name: "Lowest fees" }));
    expect(replace).toHaveBeenCalledWith(expect.stringContaining("sort=total_fees"), { scroll: false });
  });

  it("explains an unsupported corridor", async () => {
    respondWith(makeQuery({ pair_supported: false, results: [], send_currency: "USD", receive_currency: "JPY" }));
    renderWithQuery(<ComparisonResults search={{ ...search, to: "JPY" }} />);
    expect(await screen.findByText("We don't compare USD to JPY yet")).toBeInTheDocument();
  });

  it("says rates are out of date rather than showing them", async () => {
    respondWith(makeQuery({ results: [], excluded_summary: { stale: 3 } }));
    renderWithQuery(<ComparisonResults search={search} />);
    expect(await screen.findByText("No current rates right now")).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("shows a service error with retry", async () => {
    respondWith({ detail: "boom" }, 500);
    renderWithQuery(<ComparisonResults search={search} />);
    expect(await screen.findByText("The comparison service had a problem")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("shows a network failure distinctly", async () => {
    server.use(http.post(`${API}/comparisons/search`, () => HttpResponse.error()));
    renderWithQuery(<ComparisonResults search={search} />);
    expect(await screen.findByText("We couldn't reach Days Rate")).toBeInTheDocument();
  });
});

describe("describeEmpty", () => {
  it("lists why providers were left out", () => {
    const { body } = describeEmpty(makeQuery({ results: [], excluded_summary: { outside_limits: 2, stale: 1 } }));
    expect(body).toContain("2 providers: amount outside the provider's limits");
    expect(body).toContain("1 provider: rate too old to show as current");
  });

  it("handles a corridor with no providers at all", () => {
    expect(describeEmpty(makeQuery({ results: [] })).title).toBe("No providers available");
  });
});
