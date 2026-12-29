import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { server } from "@/test/server";
import { renderWithQuery } from "@/test/render";
import type { AdminBranch } from "@/lib/internal/types";
import { BranchList, BranchQueue } from "./branches";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/internal/compliance/branches" }));

const I = "http://localhost:3000/api/internal";
const branch = (over: Partial<AdminBranch> = {}): AdminBranch => ({
  id: 51, institution: 9, institution_name: "Acme FX", institution_status: "VERIFIED", name: "Lagos Main", code: "LOS1", address_line1: "1 Marina", city: "Lagos",
  state_region: "", country_name: "Nigeria", phone: "", email: "", status: "PENDING", is_active: true, services: ["BANK_DEPOSIT"], can_decide: true, created_at: "2026-12-01T09:10:00Z", ...over,
});

describe("branch review", () => {
  it("verifies a pending branch", async () => {
    let body: unknown;
    server.use(http.post(`${I}/platform-admin/branches/51/status`, async ({ request }) => ((body = await request.json()), HttpResponse.json({}))));
    const reload = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderWithQuery(<BranchList branches={[branch()]} reload={reload} />);
    await user.click(screen.getByRole("button", { name: "Verify Lagos Main" }));
    await waitFor(() => expect(body).toEqual({ status: "VERIFIED", reason: "" }));
    expect(reload).toHaveBeenCalled();
  });

  it("will not reject or suspend without a reason, and sends it when given", async () => {
    let calls = 0;
    let body: unknown;
    server.use(http.post(`${I}/platform-admin/branches/51/status`, async ({ request }) => ((calls += 1), (body = await request.json()), HttpResponse.json({}))));
    const user = userEvent.setup();
    renderWithQuery(<BranchList branches={[branch()]} reload={async () => undefined} />);
    await user.click(screen.getByRole("button", { name: "Reject Lagos Main" }));
    expect(await screen.findByText(/Say why/)).toBeInTheDocument();
    expect(calls).toBe(0);
    await user.type(screen.getByLabelText("Reason for Lagos Main"), "Address not found");
    await user.click(screen.getByRole("button", { name: "Reject Lagos Main" }));
    await waitFor(() => expect(body).toEqual({ status: "REJECTED", reason: "Address not found" }));
  });

  it("offers only the decisions that make sense for the current status", () => {
    renderWithQuery(<BranchList branches={[branch({ status: "VERIFIED" })]} reload={async () => undefined} />);
    expect(screen.queryByRole("button", { name: "Verify Lagos Main" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Reject Lagos Main" })).toBeNull();
    expect(screen.getByRole("button", { name: "Suspend Lagos Main" })).toBeInTheDocument();
  });

  it("gives a reviewer who belongs to the institution no buttons, and says why", () => {
    renderWithQuery(<BranchList branches={[branch({ can_decide: false })]} reload={async () => undefined} />);
    expect(screen.getByText(/You belong to this institution/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Verify|Reject|Suspend/ })).toBeNull();
  });

  it("shows the refusal from the server", async () => {
    server.use(http.post(`${I}/platform-admin/branches/51/status`, () => HttpResponse.json({ detail: "You belong to this institution, so someone else must review it." }, { status: 403 })));
    const user = userEvent.setup();
    renderWithQuery(<BranchList branches={[branch()]} reload={async () => undefined} />);
    await user.click(screen.getByRole("button", { name: "Verify Lagos Main" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("someone else must review it");
  });

  it("warns that a branch of an unverified institution will not be public yet", () => {
    renderWithQuery(<BranchList branches={[branch({ institution_status: "PENDING_REVIEW" })]} reload={async () => undefined} />);
    expect(screen.getByText(/will not appear publicly until the institution is verified too/)).toBeInTheDocument();
  });
});

describe("branch queue", () => {
  it("starts on pending branches and filters by status and search", async () => {
    const seen: string[] = [];
    server.use(http.get(`${I}/platform-admin/branches`, ({ request }) => {
      seen.push(new URL(request.url).search);
      return HttpResponse.json({ count: 1, next: null, previous: null, results: [branch()] });
    }));
    const user = userEvent.setup();
    renderWithQuery(<BranchQueue />);
    expect(await screen.findByText("Lagos Main")).toBeInTheDocument();
    expect(screen.getByText("Acme FX", { exact: false })).toBeInTheDocument();
    expect(seen[0]).toContain("status=PENDING");
    await user.selectOptions(screen.getByLabelText("Status"), "VERIFIED");
    await waitFor(() => expect(seen.some((s) => s.includes("status=VERIFIED"))).toBe(true));
    await user.type(screen.getByLabelText("Search"), "lagos{enter}");
    await waitFor(() => expect(seen.some((s) => s.includes("search=lagos"))).toBe(true));
  });

  it("says when nothing is waiting", async () => {
    server.use(http.get(`${I}/platform-admin/branches`, () => HttpResponse.json({ count: 0, next: null, previous: null, results: [] })));
    renderWithQuery(<BranchQueue />);
    expect(await screen.findByText("Nothing here.")).toBeInTheDocument();
  });
});
