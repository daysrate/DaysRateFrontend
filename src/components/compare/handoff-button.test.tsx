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
      return HttpResponse.json(
        body ?? {
          reference: CLICK,
          click_id: CLICK,
          destination_url: destination,
          redirect_url: `http://internal:8000/api/v1/handoffs/${CLICK}/redirect/`,
          expires_at: "2026-12-17T12:15:00Z",
          opens_provider_app: false,
        },
        { status },
      );
    }),
  );
  const navigate = vi.fn();
  const onExpired = vi.fn();
  renderWithQuery(<HandoffButton resultId={42} rank={1} providerName="Alpha BDC" navigate={navigate} onExpired={onExpired} />);
  return { navigate, onExpired, requestBody: () => requestBody };
}

describe("HandoffButton", () => {
  it("shows the hand-off screen first and records nothing until Continue", async () => {
    const user = userEvent.setup();
    let called = false;
    server.use(http.post(`${API}/handoffs`, () => { called = true; return HttpResponse.json({}, { status: 500 }); }));
    renderWithQuery(<HandoffButton resultId={1} rank={1} providerName="Alpha BDC" netPayout="1492500.00" receiveCurrency="NGN" indicative />);
    await user.click(screen.getByRole("button", { name: /go to alpha bdc/i }));
    expect(await screen.findByRole("heading", { name: "Continue to Alpha BDC" })).toBeInTheDocument();
    expect(screen.getByText("1,492,500.00 NGN")).toBeInTheDocument();
    expect(screen.getByText(/Days Rate never sees or holds it/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to results" }));
    expect(called).toBe(false);
  });

  it("sends only ids and the channel, then goes through the same-origin redirect link", async () => {
    const user = userEvent.setup();
    const dest = `https://provider.example/fx?utm_source=daysrate&dr_click=${CLICK}`;
    const { navigate, requestBody } = setup(dest);
    await user.click(screen.getByRole("button", { name: /go to alpha bdc/i }));
    await user.click(await screen.findByRole("button", { name: "Continue to Alpha BDC" }));

    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith(`${window.location.origin}/backend/handoffs/${CLICK}/redirect`),
    );
    expect(requestBody()).toEqual({ comparison_result: 42, channel: "WEB" });
  });

  it("passes a campaign code through for the backend to check", async () => {
    const user = userEvent.setup();
    let body: unknown;
    server.use(
      http.post(`${API}/handoffs`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ code: "quote_expired" }, { status: 409 });
      }),
    );
    renderWithQuery(<HandoffButton resultId={7} rank={1} providerName="Alpha BDC" campaign="spring-fx" />);
    await user.click(screen.getByRole("button", { name: /go to alpha bdc/i }));
    await user.click(await screen.findByRole("button", { name: "Continue to Alpha BDC" }));
    await waitFor(() => expect(body).toEqual({ comparison_result: 7, channel: "WEB", campaign: "spring-fx" }));
  });

  it("refuses a malformed handoff reference", async () => {
    const user = userEvent.setup();
    const { navigate } = setup("", 201, {
      reference: "../../evil",
      click_id: "x",
      destination_url: "https://provider.example/",
      redirect_url: "https://evil.example/",
      expires_at: "2026-12-17T12:15:00Z",
      opens_provider_app: false,
    });
    await user.click(screen.getByRole("button", { name: /go to alpha bdc/i }));
    await user.click(await screen.findByRole("button", { name: "Continue to Alpha BDC" }));
    expect(await screen.findByText("This provider has no secure website on record.")).toBeInTheDocument();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("refuses to navigate to a non-https destination", async () => {
    const user = userEvent.setup();
    const { navigate } = setup("javascript:alert(1)");
    await user.click(screen.getByRole("button", { name: /go to alpha bdc/i }));
    await user.click(await screen.findByRole("button", { name: "Continue to Alpha BDC" }));

    expect(await screen.findByText("This provider has no secure website on record.")).toBeInTheDocument();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("explains an expired quotation and tells the page", async () => {
    const user = userEvent.setup();
    const { navigate, onExpired } = setup("", 409, { code: "quote_expired", detail: "no longer current" });
    await user.click(screen.getByRole("button", { name: /go to alpha bdc/i }));
    await user.click(await screen.findByRole("button", { name: "Continue to Alpha BDC" }));

    expect(await screen.findByText("This quotation has expired. Refresh to see current rates.")).toBeInTheDocument();
    expect(onExpired).toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("falls back to a generic message for unknown failures", async () => {
    const user = userEvent.setup();
    setup("", 500, { detail: "boom" });
    await user.click(screen.getByRole("button", { name: /go to alpha bdc/i }));
    await user.click(await screen.findByRole("button", { name: "Continue to Alpha BDC" }));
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
