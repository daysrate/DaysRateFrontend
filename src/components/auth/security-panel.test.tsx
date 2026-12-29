import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { server } from "@/test/server";
import { SecurityPanel } from "./security-panel";

const push = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));

const SITE = "http://localhost:3000";
beforeEach(() => {
  push.mockReset();
  refresh.mockReset();
});

describe("SecurityPanel", () => {
  it("walks through setup, then shows recovery codes once", async () => {
    let enrolled = false;
    server.use(
      http.get(`${SITE}/api/mfa/status`, () => HttpResponse.json({ enrolled, required: true, recovery_codes_remaining: enrolled ? 8 : 0 })),
      http.post(`${SITE}/api/mfa/setup`, () => HttpResponse.json({ secret: "ABCDEFGHIJKLMNOP", otpauth_uri: "otpauth://totp/x" })),
      http.post(`${SITE}/api/mfa/confirm`, () => ((enrolled = true), HttpResponse.json({ recovery_codes: ["aaaaa-bbbbb", "ccccc-ddddd"] }))),
    );
    const user = userEvent.setup();
    render(<SecurityPanel setupRequired />);
    expect(await screen.findByText(/needs two-step verification/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Set up two-step verification" }));
    expect(await screen.findByTestId("setup-key")).toHaveTextContent("ABCDEFGHIJKLMNOP");
    await user.click(screen.getByRole("button", { name: "Turn on" }));
    expect(await screen.findByText("Enter the 6-digit code from your app.")).toBeInTheDocument();
    await user.type(screen.getByLabelText("6-digit code"), "123456");
    await user.click(screen.getByRole("button", { name: "Turn on" }));
    expect(await screen.findByText("aaaaa-bbbbb")).toBeInTheDocument();
    // Saving the codes is the only way forward.
    expect(screen.getByRole("button", { name: "Done" })).toBeDisabled();
    await user.click(screen.getByLabelText(/saved these somewhere safe/));
    await user.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/account"));
  });

  it("shows the backend's message for a wrong code and stays on the step", async () => {
    server.use(
      http.get(`${SITE}/api/mfa/status`, () => HttpResponse.json({ enrolled: false, required: false, recovery_codes_remaining: 0 })),
      http.post(`${SITE}/api/mfa/setup`, () => HttpResponse.json({ secret: "KEY", otpauth_uri: "otpauth://x" })),
      http.post(`${SITE}/api/mfa/confirm`, () => HttpResponse.json({ code: "mfa_invalid", detail: "That code isn't right. Check the app and try again." }, { status: 400 })),
    );
    const user = userEvent.setup();
    render(<SecurityPanel />);
    await user.click(await screen.findByRole("button", { name: "Set up two-step verification" }));
    await user.type(await screen.findByLabelText("6-digit code"), "000000");
    await user.click(screen.getByRole("button", { name: "Turn on" }));
    expect(await screen.findByText(/isn't right/)).toBeInTheDocument();
    expect(screen.getByTestId("setup-key")).toBeInTheDocument();
  });

  it("offers 'Turn off' only when it isn't mandatory", async () => {
    server.use(http.get(`${SITE}/api/mfa/status`, () => HttpResponse.json({ enrolled: true, required: true, recovery_codes_remaining: 3 })));
    const { unmount } = render(<SecurityPanel />);
    expect(await screen.findByText(/3 unused recovery codes/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Turn off" })).not.toBeInTheDocument();
    expect(screen.getByText(/can't be turned off/)).toBeInTheDocument();
    unmount();

    server.use(http.get(`${SITE}/api/mfa/status`, () => HttpResponse.json({ enrolled: true, required: false, recovery_codes_remaining: 1 })));
    render(<SecurityPanel />);
    expect(await screen.findByRole("button", { name: "Turn off" })).toBeInTheDocument();
    expect(screen.getByText(/1 unused recovery code\./)).toBeInTheDocument();
  });
});
