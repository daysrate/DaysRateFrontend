import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { countries, currencies, pairs } from "@/test/fixtures";
import { FxCalculator } from "./fx-calculator";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const initial = { amount: "1000", from: "USD", to: "NGN", sendCountry: "", receiveCountry: "", method: "" as const, sort: "net_payout" as const };

function renderCalculator(overrides: Partial<React.ComponentProps<typeof FxCalculator>> = {}) {
  return render(<FxCalculator currencies={currencies} pairs={pairs} countries={countries} initial={initial} {...overrides} />);
}

describe("FxCalculator", () => {
  beforeEach(() => push.mockReset());

  it("submits a valid search to /compare with every field in the URL", async () => {
    const user = userEvent.setup();
    renderCalculator();
    await user.clear(screen.getByLabelText("You send"));
    await user.type(screen.getByLabelText("You send"), "250.50");
    await user.selectOptions(screen.getByLabelText("Receiving in"), "NG");
    await user.selectOptions(screen.getByLabelText("Delivery method"), "CASH_PICKUP");
    await user.click(screen.getByRole("button", { name: /compare rates/i }));

    await waitFor(() => expect(push).toHaveBeenCalledOnce());
    const url = new URL(push.mock.calls[0][0], "http://x");
    expect(url.pathname).toBe("/compare");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      amount: "250.50",
      from: "USD",
      to: "NGN",
      receiveCountry: "NG",
      method: "CASH_PICKUP",
    });
  });

  it("keeps a campaign from the landing URL", async () => {
    window.history.replaceState(null, "", "/?campaign=spring-fx");
    try {
      const user = userEvent.setup();
      renderCalculator();
      await user.click(screen.getByRole("button", { name: /compare rates/i }));
      await waitFor(() => expect(push).toHaveBeenCalledOnce());
      expect(new URL(push.mock.calls[0][0], "http://x").searchParams.get("campaign")).toBe("spring-fx");
    } finally {
      window.history.replaceState(null, "", "/");
    }
  });

  it("validates the amount and does not submit", async () => {
    const user = userEvent.setup();
    renderCalculator();
    await user.clear(screen.getByLabelText("You send"));
    await user.type(screen.getByLabelText("You send"), "12.345");
    await user.click(screen.getByRole("button", { name: /compare rates/i }));

    expect(await screen.findByText("Use numbers only, with up to 2 decimal places")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("swaps currencies", async () => {
    const user = userEvent.setup();
    renderCalculator();
    await user.click(screen.getByRole("button", { name: "Swap currencies" }));
    expect(screen.getByRole("button", { name: /^Send currency: NGN/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Receive currency: USD/ })).toBeInTheDocument();
  });

  it("selects a currency through search", async () => {
    const user = userEvent.setup();
    renderCalculator();
    await user.click(screen.getByRole("button", { name: /^Send currency/ }));
    await user.type(screen.getByLabelText("Search send currency"), "pound");
    await user.click(await screen.findByRole("option", { name: /GBP/ }));
    expect(screen.getByRole("button", { name: /^Send currency: GBP/ })).toBeInTheDocument();
  });

  it("blocks an unsupported corridor with an explanation", async () => {
    const user = userEvent.setup();
    renderCalculator({ initial: { ...initial, to: "JPY" } });
    await user.click(screen.getByRole("button", { name: /compare rates/i }));
    expect(await screen.findByText("We don't compare USD to JPY yet.")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("leaves the corridor check to the backend when pairs couldn't load", async () => {
    const user = userEvent.setup();
    renderCalculator({ pairs: null, initial: { ...initial, to: "JPY" } });
    await user.click(screen.getByRole("button", { name: /compare rates/i }));
    await waitFor(() => expect(push).toHaveBeenCalledOnce());
  });
});
