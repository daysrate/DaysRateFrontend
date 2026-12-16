import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { renderWithQuery } from "@/test/render";
import { API, server } from "@/test/server";
import { HandoffButton, isSafeDestination } from "./handoff-button";

const CLICK = "3d6f0a1e-0000-4000-8000-000000000001";

function setup(destination: string, status = 201, body?: unknown) {
  let requestBody: unknown;
  server.use(
    http.post(`${API}/handoffs`, async ({ request }) => {
      requestBody = await request.json();
      return HttpResponse.json(body ?? { click_id: CLICK, destination_url: destination }, { status });
    }),
  );
  const navigate = vi.fn();
  const onExpired = vi.fn();
  renderWithQuery(<HandoffButton resultId={42} rank={1} providerName="Alpha BDC" navigate={navigate} onExpired={onExpired} />);
  return { navigate, onExpired, requestBody: () => requestBody };
}

describe("HandoffButton", () => {
  it("records the click with only the result id, then goes to the backend-built destination", async () => {
    const user = userEvent.setup();
    const dest = `https://provider.example/fx?utm_source=daysrate&dr_click=${CLICK}`;
    const { navigate, requestBody } = setup(dest);
    await user.click(screen.getByRole("button", { name: /go to alpha bdc/i }));

    await waitFor(() => expect(navigate).toHaveBeenCalledWith(dest));
    expect(requestBody()).toEqual({ comparison_result: 42 });
  });

  it("refuses to navigate to a non-https destination", async () => {
    const user = userEvent.setup();
    const { navigate } = setup("javascript:alert(1)");
    await user.click(screen.getByRole("button", { name: /go to alpha bdc/i }));

    expect(await screen.findByText("This provider has no secure website on record.")).toBeInTheDocument();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("explains an expired quotation and tells the page", async () => {
    const user = userEvent.setup();
    const { navigate, onExpired } = setup("", 409, { code: "quote_expired", detail: "no longer current" });
    await user.click(screen.getByRole("button", { name: /go to alpha bdc/i }));

    expect(await screen.findByText("This quotation has expired. Refresh to see current rates.")).toBeInTheDocument();
    expect(onExpired).toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("falls back to a generic message for unknown failures", async () => {
    const user = userEvent.setup();
    setup("", 500, { detail: "boom" });
    await user.click(screen.getByRole("button", { name: /go to alpha bdc/i }));
    expect(await screen.findByText("We couldn't open this provider right now. Please try again.")).toBeInTheDocument();
  });
});

describe("isSafeDestination", () => {
  it.each([
    ["https://provider.example/x", true],
    ["http://provider.example/x", false],
    ["javascript:alert(1)", false],
    ["//evil.example", false],
    ["not a url", false],
  ])("%s -> %s", (url, expected) => {
    expect(isSafeDestination(url)).toBe(expected);
  });
});
