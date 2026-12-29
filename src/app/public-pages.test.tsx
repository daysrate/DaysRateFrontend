import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { MAIN_NAV, FOOTER_GROUPS } from "@/components/layout/nav-links";
import { INDEXABLE_PATHS } from "@/lib/site";
import { renderWithQuery } from "@/test/render";
import { API, server } from "@/test/server";
import BusinessPage from "./business/page";
import ForInstitutionsPage from "./for-institutions/page";

describe("navigation", () => {
  it("has no 'coming soon' entries left, and every main link is a real page", () => {
    expect(MAIN_NAV.filter((n) => !n.ready)).toEqual([]);
    for (const path of ["/rates", "/business", "/for-institutions"]) expect(INDEXABLE_PATHS).toContain(path);
    const footer = FOOTER_GROUPS.flatMap((g) => g.links.map((l) => l.href));
    expect(footer).toEqual(expect.arrayContaining(["/rates", "/for-institutions", "/business", "/data"]));
  });
});

describe("for institutions", () => {
  it("states that applying is not approval and that Days Rate holds no money", () => {
    render(<ForInstitutionsPage />);
    expect(screen.getByText(/Applying is not approval/)).toBeInTheDocument();
    expect(screen.getByText(/never holds, moves or settles customers/)).toBeInTheDocument();
    expect(screen.getByText(/Automatic feeds from a provider.* are not available to institutions yet/)).toBeInTheDocument();
  });

  it("links to registration and the portal, and promises nothing about outcomes", () => {
    render(<ForInstitutionsPage />);
    expect(screen.getByRole("link", { name: "Register your institution" })).toHaveAttribute("href", "/register");
    expect(screen.getByRole("link", { name: "Go to the institution portal" })).toHaveAttribute("href", "/portal");
    expect(document.body.textContent).not.toMatch(/guarantee|instant|approved within/i);
    expect(screen.getByText(/can be refused or paused/)).toBeInTheDocument();
  });
});

describe("for businesses", () => {
  it("separates what exists from what does not", () => {
    renderWithQuery(<BusinessPage />);
    expect(screen.getByRole("heading", { name: "Available now" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Not available yet" })).toBeInTheDocument();
    expect(screen.getByText(/nothing is sold through the website yet/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Rate comparison" })).toHaveAttribute("href", "/compare");
  });

  it("offers only business topics and sends the topic's label", async () => {
    let sent: Record<string, unknown> = {};
    server.use(http.post(`${API}/config/contact/submit`, async ({ request }) => ((sent = (await request.json()) as Record<string, unknown>), HttpResponse.json({ status: "received" }, { status: 201 }))));
    const user = userEvent.setup();
    renderWithQuery(<BusinessPage />);
    const options = screen.getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Business enquiry", "Becoming a Days Rate partner", "Data licensing enquiry"]);
    await user.type(screen.getByLabelText("Your name"), "Ada Obi");
    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.type(screen.getByLabelText("Message"), "We pay suppliers abroad monthly.");
    await user.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByText("Message received")).toBeInTheDocument();
    expect(sent.msg_subject).toBe("Business enquiry");
  });
});

describe("data licensing page", () => {
  const CATALOGUE = `${API}/data-products`;
  it("says plainly that nothing is listed yet, while still offering the enquiry", async () => {
    server.use(http.get(CATALOGUE, () => HttpResponse.json([])));
    const { default: DataPage } = await import("./data/page");
    renderWithQuery(await DataPage());
    expect(screen.getByText("No data products are available for licensing yet")).toBeInTheDocument();
    expect(screen.getByText(/A listing is not a licence/)).toBeInTheDocument();
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Data licensing enquiry"]);
    expect(document.body.textContent).not.toMatch(/buy now|subscribe|pricing from|\$\d/i);
  });

  it("lists only what the backend lists", async () => {
    server.use(http.get(CATALOGUE, () => HttpResponse.json([{ code: "pair-history", name: "Pair history", description: "Daily figures for a pair.", kind: "Daily history for a currency pair" }])));
    const { default: DataPage } = await import("./data/page");
    renderWithQuery(await DataPage());
    expect(screen.getByText("Pair history")).toBeInTheDocument();
    expect(screen.queryByText("No data products are available for licensing yet")).toBeNull();
  });

  it("does not show a catalogue it could not load", async () => {
    server.use(http.get(CATALOGUE, () => HttpResponse.json({ detail: "x" }, { status: 500 })));
    const { default: DataPage } = await import("./data/page");
    renderWithQuery(await DataPage());
    expect(screen.getByText("The catalogue is temporarily unavailable")).toBeInTheDocument();
  });
});
