import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { currencies, pairs } from "@/test/fixtures";
import { renderWithQuery } from "@/test/render";
import { server } from "@/test/server";
import { HomeCalculator } from "./home-calculator";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const SITE = "http://localhost:3000";
const initial = { amount: "1000", from: "USD", to: "NGN", sendCountry: "", receiveCountry: "", method: "" as const, sort: "net_payout" as const };
const offer = (rank: number, name: string, payout: string) => ({
  rank,
  provider_name: name,
  provider_verified: true,
  net_payout: payout,
  delivery_method: "BANK_TRANSFER",
  estimated_delivery_minutes: 60,
  last_updated: new Date().toISOString(),
});

describe("HomeCalculator", () => {
  beforeEach(() => push.mockReset());

  it("shows the best payout in the recipient box, the top three, and how many providers there are", async () => {
    server.use(
      http.post(`${SITE}/api/quote`, () =>
        HttpResponse.json({
          pair: "USD/NGN",
          offers: [offer(1, "Provider A", "1521840.74"), offer(2, "Provider B", "1517300.00"), offer(3, "Provider C", "1509946.00"), offer(4, "Provider D", "1500000.00")],
        }),
      ),
    );
    renderWithQuery(<HomeCalculator currencies={currencies} pairs={pairs} initial={initial} />);
    expect(await screen.findByText("1,521,840.74")).toBeInTheDocument();
    expect(screen.getByText(/Top 3 of 4 providers/)).toBeInTheDocument();
    expect(screen.getByText("Provider C")).toBeInTheDocument();
    expect(screen.queryByText("Provider D")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Compare all 4 providers" })).toBeInTheDocument();
  });

  it("says when no provider has a rate, and still lets you compare", async () => {
    server.use(http.post(`${SITE}/api/quote`, () => HttpResponse.json({ pair: "USD/NGN", offers: [] })));
    const user = userEvent.setup();
    renderWithQuery(<HomeCalculator currencies={currencies} pairs={pairs} initial={initial} />);
    expect(await screen.findByText(/No provider has a current rate for USD → NGN/)).toBeInTheDocument();
    await user.clear(screen.getByLabelText("You send"));
    await user.type(screen.getByLabelText("You send"), "250");
    await user.click(screen.getByRole("button", { name: "Compare rates" }));
    await waitFor(() => expect(push).toHaveBeenCalledOnce());
    const url = new URL(push.mock.calls[0][0], "http://x");
    expect(url.pathname).toBe("/compare");
    expect(Object.fromEntries(url.searchParams)).toEqual({ amount: "250", from: "USD", to: "NGN" });
  });

  it("swaps the currencies", async () => {
    server.use(http.post(`${SITE}/api/quote`, () => HttpResponse.json({ pair: null, offers: [] })));
    const user = userEvent.setup();
    renderWithQuery(<HomeCalculator currencies={currencies} pairs={pairs} initial={initial} />);
    await user.click(screen.getByRole("button", { name: "Swap currencies" }));
    expect(screen.getByRole("button", { name: /^Send currency: NGN/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Receive currency: USD/ })).toBeInTheDocument();
  });
});
