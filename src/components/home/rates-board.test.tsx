import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import type { HistoricalRates, MarketPoint, Quotation } from "@/lib/api/types";
import { renderWithQuery } from "@/test/render";
import { server } from "@/test/server";
import { RatesBoard } from "./rates-board";

const BACKEND = "http://localhost:3000/backend";

const quote = (sell: string, type: string): Quotation => ({
  id: Number(sell),
  pair: "USD/NGN",
  source: 1,
  source_name: "Provider",
  institution_type: type,
  buy_rate: null,
  sell_rate: sell,
  mid_rate: null,
  quote_type: "INDICATIVE",
  rate_timestamp: new Date().toISOString(),
  status: "CURRENT",
});
const day = (average: string | null): MarketPoint => ({
  date: "2026-12-21",
  status: average ? "ok" : "insufficient",
  average,
  median: average,
  low: average,
  high: average,
  spread_pct: null,
  spread_providers: 0,
  providers: 3,
  quotes: 3,
});
const history = (average: string | null) => ({ pair: "USD/NGN", series: [day(average)] }) as unknown as HistoricalRates;

describe("RatesBoard", () => {
  it("narrows every column to one provider type when its tab is picked", async () => {
    const asked: string[] = [];
    server.use(
      http.get(`${BACKEND}/rates/current`, ({ request }) => {
        asked.push(new URL(request.url).searchParams.get("institution_type") ?? "");
        return HttpResponse.json([quote("1530.00", "BANK")]);
      }),
      http.get(`${BACKEND}/market-intelligence/historical-rates`, ({ request }) => {
        asked.push(`history:${new URL(request.url).searchParams.get("institution_type")}`);
        return HttpResponse.json(history(null));
      }),
    );
    const user = userEvent.setup();
    const all = [{ pair: "USD/NGN", current: [quote("1526.42", "BUREAU_DE_CHANGE"), quote("1500.00", "BANK")], history: history("1518.10") }];
    renderWithQuery(<RatesBoard rows={all} minimumProviders={3} rateLabel="Indicative provider rates" />);

    const row = () => screen.getByRole("row", { name: /USD → NGN/ });
    expect(within(row()).getByText("1,526.42")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: "Banks" }));
    expect(await within(row()).findByText("1,530.00")).toBeInTheDocument();
    expect(asked).toEqual(expect.arrayContaining(["BANK", "history:BANK"]));
    // The bank-only average is held back by the backend, so it shows a dash, not the overall figure.
    expect(within(row()).queryByText("1,518.10")).not.toBeInTheDocument();
    expect(screen.getByText(/Showing banks only/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "All" }));
    expect(within(row()).getByText("1,526.42")).toBeInTheDocument();
  });
});
