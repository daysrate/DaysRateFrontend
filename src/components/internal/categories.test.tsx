import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { server } from "@/test/server";
import { renderWithQuery } from "@/test/render";
import type { AdminCategory, StaffRoles } from "@/lib/internal/types";
import { CategoryManager } from "./categories";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), usePathname: () => "/internal/content/categories" }));

const I = "http://localhost:3000/api/internal";
const roles = (over: Partial<StaffRoles>): StaffRoles => ({ platform_admin: false, compliance: false, finance: false, content_author: true, content_editor: false, market_analyst: false, any: true, ...over });
const asRoles = (r: StaffRoles) => server.use(http.get(`${I}/me/staff-roles`, () => HttpResponse.json(r)));
const cat = (id: number, name: string, over: Partial<AdminCategory> = {}): AdminCategory => ({ id, slug: name.toLowerCase().replace(/ /g, "-"), name, description: "", display_order: id, is_active: true, ...over });
const serve = (rows: AdminCategory[]) => server.use(http.get(`${I}/platform-admin/academy/categories`, () => HttpResponse.json(rows)));

describe("category manager", () => {
  it("tells an empty install what to do", async () => {
    asRoles(roles({ content_editor: true }));
    serve([]);
    renderWithQuery(<CategoryManager />);
    expect(await screen.findByText(/No categories yet/)).toBeInTheDocument();
  });

  it("adds a category with an address made from its name", async () => {
    asRoles(roles({ content_editor: true }));
    serve([]);
    let body: unknown;
    server.use(http.post(`${I}/platform-admin/academy/categories`, async ({ request }) => ((body = await request.json()), HttpResponse.json({}, { status: 201 }))));
    const user = userEvent.setup();
    renderWithQuery(<CategoryManager />);
    await user.type(await screen.findByLabelText("Name"), "Sending Money Abroad");
    expect(screen.getByText("sending-money-abroad")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add category" }));
    await waitFor(() => expect(body).toEqual({ name: "Sending Money Abroad", slug: "sending-money-abroad", description: "", is_active: true }));
  });

  it("will not add a nameless category", async () => {
    asRoles(roles({ content_editor: true }));
    serve([]);
    let called = false;
    server.use(http.post(`${I}/platform-admin/academy/categories`, () => ((called = true), HttpResponse.json({}))));
    const user = userEvent.setup();
    renderWithQuery(<CategoryManager />);
    await user.click(await screen.findByRole("button", { name: "Add category" }));
    expect(await screen.findByText("Give the category a name.")).toBeInTheDocument();
    expect(called).toBe(false);
  });

  it("shows the server's refusal, for example a name already in use", async () => {
    asRoles(roles({ content_editor: true }));
    serve([]);
    server.use(http.post(`${I}/platform-admin/academy/categories`, () => HttpResponse.json({ slug: ["article category with this slug already exists."] }, { status: 400 })));
    const user = userEvent.setup();
    renderWithQuery(<CategoryManager />);
    await user.type(await screen.findByLabelText("Name"), "Guides");
    await user.click(screen.getByRole("button", { name: "Add category" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("already exists");
  });

  it("renames, hides and reorders", async () => {
    asRoles(roles({ content_editor: true }));
    serve([cat(1, "Guides"), cat(2, "News")]);
    const calls: { path: string; body: unknown }[] = [];
    server.use(
      http.patch(`${I}/platform-admin/academy/categories/:id`, async ({ request, params }) => (calls.push({ path: `patch ${params.id}`, body: await request.json() }), HttpResponse.json({}))),
      http.post(`${I}/platform-admin/academy/categories/reorder`, async ({ request }) => (calls.push({ path: "reorder", body: await request.json() }), HttpResponse.json([]))),
    );
    const user = userEvent.setup();
    renderWithQuery(<CategoryManager />);
    await user.click(await screen.findByRole("button", { name: "Edit Guides" }));
    await user.clear(screen.getByLabelText("Name of Guides"));
    await user.type(screen.getByLabelText("Name of Guides"), "How-to guides");
    await user.click(screen.getByRole("button", { name: "Save Guides" }));
    await waitFor(() => expect(calls[0]).toEqual({ path: "patch 1", body: { name: "How-to guides", description: "" } }));
    await user.click(screen.getByRole("button", { name: "Hide News" }));
    await waitFor(() => expect(calls[1]).toEqual({ path: "patch 2", body: { is_active: false } }));
    await user.click(screen.getByRole("button", { name: "Move News up" }));
    await waitFor(() => expect(calls[2]).toEqual({ path: "reorder", body: { ids: [2, 1] } }));
    expect(screen.getByRole("button", { name: "Move Guides up" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move News down" })).toBeDisabled();
  });

  it("is read-only for an author who is not an editor", async () => {
    asRoles(roles({ content_editor: false }));
    serve([cat(1, "Guides")]);
    renderWithQuery(<CategoryManager />);
    expect(await screen.findByText("Guides")).toBeInTheDocument();
    expect(screen.getByText(/Only editors can add or change categories/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add category" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Edit Guides" })).toBeNull();
  });
});
