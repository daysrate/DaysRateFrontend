import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { DirectoryBranch, DirectoryInstitution, DirectoryRate } from "@/lib/api/types";
import { directoryHref, parseDirectoryParams } from "@/lib/directory-params";
import { BranchList } from "./branch-list";
import { DirectoryFilters } from "./directory-filters";
import { InstitutionCard } from "./institution-card";
import { InstitutionRates } from "./institution-rates";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/institutions" }));

const institution: DirectoryInstitution = {
  slug: "alpha-fx",
  display_name: "Alpha FX",
  legal_name: "Alpha Exchange Ltd",
  institution_type: "BUREAU_DE_CHANGE",
  institution_type_label: "Bureau de change",
  country: { iso_code: "NG", name: "Nigeria" },
  logo: null,
  description: "Lagos bureau de change.",
  supported_currencies: ["USD", "NGN", "GBP", "EUR", "CAD", "AED", "ZAR", "GHS"],
  branch_count: 1,
  verified_at: "2026-11-01T00:00:00Z",
};

const rate = (overrides: Partial<DirectoryRate> = {}): DirectoryRate => ({
  id: 1,
  pair: "USD/NGN",
  branch: "Ikeja",
  buy_rate: "1480.00000000",
  sell_rate: "1500.00000000",
  mid_rate: null,
  fixed_fee: "0.00",
  variable_fee_bps: 0,
  delivery_method: "BRANCH",
  quote_type: "INDICATIVE",
  rate_timestamp: new Date().toISOString(),
  valid_until: new Date(Date.now() + 3_600_000).toISOString(),
  ...overrides,
});

describe("InstitutionCard", () => {
  it("links to the profile and summarises without inventing anything", () => {
    render(<InstitutionCard institution={institution} />);
    expect(screen.getByRole("link", { name: "Alpha FX" })).toHaveAttribute("href", "/institutions/alpha-fx");
    expect(screen.getByText("Verified")).toBeInTheDocument();
    expect(screen.getByText(/1 verified branch/)).toBeInTheDocument();
    expect(screen.getByText("+2 more")).toBeInTheDocument();
  });

  it("shows the current-rate summary the directory returns", () => {
    const updated = new Date(Date.now() - 4 * 60_000).toISOString();
    render(
      <InstitutionCard
        institution={{ ...institution, current_pairs: 3, rates_updated_at: updated, delivery_methods: [{ value: "BRANCH", label: "Physical counter" }] }}
      />,
    );
    expect(screen.getByText("Pairs with a current rate").nextElementSibling).toHaveTextContent("3");
    expect(screen.getByText("4 minutes ago")).toBeInTheDocument();
    expect(screen.getByText("Physical counter")).toBeInTheDocument();
  });

  it("says when there are no branches", () => {
    render(<InstitutionCard institution={{ ...institution, branch_count: 0 }} />);
    expect(screen.getByText(/No listed branches/)).toBeInTheDocument();
  });
});

describe("InstitutionRates", () => {
  it("shows published buy and sell rates with freshness and a compare link", () => {
    render(<InstitutionRates rates={[rate()]} institutionName="Alpha FX" />);
    const row = screen.getByRole("row", { name: /USD\/NGN/ });
    expect(within(row).getByText("1,480.00")).toBeInTheDocument();
    expect(within(row).getByText("1,500.00")).toBeInTheDocument();
    expect(within(row).getByText("Physical counter")).toBeInTheDocument();
    expect(within(row).getByText(/valid until/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Compare USD → NGN/ })).toHaveAttribute(
      "href",
      expect.stringContaining("from=USD&to=NGN"),
    );
  });

  it("marks a rate that has expired since the page was served", () => {
    render(<InstitutionRates rates={[rate({ valid_until: new Date(Date.now() - 1000).toISOString() })]} institutionName="Alpha FX" />);
    expect(screen.getByText("Expired — no longer current")).toBeInTheDocument();
    expect(screen.getByText("1,500.00")).toHaveClass("line-through");
  });

  it("explains an empty rate list", () => {
    render(<InstitutionRates rates={[]} institutionName="Alpha FX" />);
    expect(screen.getByText(/has no current rates published right now/)).toBeInTheDocument();
  });
});

describe("BranchList", () => {
  const branch: DirectoryBranch = {
    id: 3,
    name: "Ikeja",
    address_line1: "1 Allen Avenue",
    address_line2: "",
    city: "Lagos",
    state_region: "Lagos",
    postal_code: "",
    country: "NG",
    latitude: null,
    longitude: null,
    phone: "+234 1 234 5678",
    supported_currencies: ["USD"],
    available_services: [{ value: "PHYSICAL_COUNTER", label: "Physical counter exchange" }],
    operating_hours: [
      { weekday: 6, weekday_label: "Sunday", opens_at: null, closes_at: null, is_closed: true, timezone: "Africa/Lagos" },
      { weekday: 0, weekday_label: "Monday", opens_at: "09:00:00", closes_at: "17:00:00", is_closed: false, timezone: "Africa/Lagos" },
    ],
  };

  it("renders address, phone, services and hours in weekday order", () => {
    render(<BranchList branches={[branch]} />);
    expect(screen.getByText("1 Allen Avenue")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "+234 1 234 5678" })).toHaveAttribute("href", "tel:+23412345678");
    expect(screen.getByText("Physical counter exchange")).toBeInTheDocument();
    const rows = screen.getAllByRole("row");
    expect(rows[0]).toHaveTextContent("Monday09:00–17:00");
    expect(rows[1]).toHaveTextContent("SundayClosed");
  });

  it("says when there are no verified branches", () => {
    render(<BranchList branches={[]} />);
    expect(screen.getByText("No verified branches listed.")).toBeInTheDocument();
  });
});

describe("DirectoryFilters", () => {
  beforeEach(() => push.mockReset());
  const options = {
    types: [{ value: "BANK", label: "Bank" }],
    countries: [{ iso_code: "NG", name: "Nigeria" }],
    currencies: ["USD"],
  };
  const empty = { search: "", country: "", type: "", currency: "" };

  it("applies a select straight away and resets to page 1", async () => {
    const user = userEvent.setup();
    render(<DirectoryFilters options={options} current={empty} />);
    await user.selectOptions(screen.getByLabelText("Country"), "NG");
    expect(push).toHaveBeenCalledWith("/institutions?country=NG", { scroll: false });
  });

  it("submits a search", async () => {
    const user = userEvent.setup();
    render(<DirectoryFilters options={options} current={empty} />);
    await user.type(screen.getByLabelText("Search by name"), "alpha{Enter}");
    expect(push).toHaveBeenCalledWith("/institutions?search=alpha", { scroll: false });
  });

  it("offers Clear only when something is filtered", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<DirectoryFilters options={options} current={empty} />);
    expect(screen.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument();
    rerender(<DirectoryFilters options={options} current={{ ...empty, country: "NG" }} />);
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(push).toHaveBeenCalledWith("/institutions", { scroll: false });
  });
});

describe("directory params", () => {
  it("drops malformed values instead of forwarding them", () => {
    expect(parseDirectoryParams({ country: "nigeria", type: "bank", currency: "usd", page: "-3", search: "  x " })).toEqual({
      search: "x",
      country: "",
      type: "BANK",
      currency: "USD",
      page: 1,
    });
  });

  it("builds clean links", () => {
    expect(directoryHref({ search: "", country: "NG", page: 1 })).toBe("/institutions?country=NG");
    expect(directoryHref({ page: 2 })).toBe("/institutions?page=2");
  });
});
