import { render, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { server } from "@/test/server";
import { AccountLink } from "./account-link";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

const session = (authenticated: boolean) => server.use(http.get("http://localhost:3000/api/auth/session", () => HttpResponse.json({ authenticated })));

describe("AccountLink", () => {
  it("offers sign in to visitors", async () => {
    session(false);
    render(<AccountLink />);
    expect(await screen.findByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
  });

  it("links signed-in users to their account", async () => {
    session(true);
    render(<AccountLink />);
    expect(await screen.findByRole("link", { name: "Account" })).toHaveAttribute("href", "/account");
  });

  it("renders nothing until it knows", () => {
    session(true);
    const { container } = render(<AccountLink />);
    expect(container).toBeEmptyDOMElement();
  });
});
