import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { server } from "@/test/server";
import { ForgotPasswordForm } from "./forgot-password-form";
import { RegisterForm } from "./register-form";
import { SignInForm } from "./sign-in-form";
import { VerifyEmailForm } from "./verify-email-form";

const push = vi.fn();
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));

const SITE = "http://localhost:3000";

beforeEach(() => {
  push.mockReset();
  refresh.mockReset();
});

describe("SignInForm", () => {
  it("validates before sending", async () => {
    const user = userEvent.setup();
    render(<SignInForm />);
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    expect(screen.getByText("Enter your password")).toBeInTheDocument();
  });

  it("goes to the requested page after signing in", async () => {
    server.use(http.post(`${SITE}/api/auth/login`, () => HttpResponse.json({ first_name: "Ada" })));
    const user = userEvent.setup();
    render(<SignInForm next="/account" />);
    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "pw");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/account"));
  });

  it("shows the server's message and offers code entry for unverified accounts", async () => {
    server.use(http.post(`${SITE}/api/auth/login`, () => HttpResponse.json({ detail: "Confirm your email address to sign in.", code: "email_unverified" }, { status: 403 })));
    const user = userEvent.setup();
    render(<SignInForm />);
    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "pw");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    const panel = await screen.findByRole("alert");
    expect(panel).toHaveTextContent("Confirm your email first");
    expect(panel).toHaveTextContent("a•••@example.com");
    expect(screen.getByRole("link", { name: "Enter your confirmation code" })).toHaveAttribute("href", "/verify-email?email=ada%40example.com");
    expect(push).not.toHaveBeenCalled();
  });
});

describe("RegisterForm", () => {
  it("checks the fields and the password match", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);
    await user.type(screen.getByLabelText("Password"), "longenough1");
    await user.type(screen.getByLabelText("Confirm password"), "different1");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("Enter your first name")).toBeInTheDocument();
    expect(screen.getByText("The passwords don't match")).toBeInTheDocument();
    expect(screen.getByText(/choose the country code/i, { selector: "p" })).toBeInTheDocument();
  });

  it("sends the details and moves on to email confirmation", async () => {
    let sent: FormData | undefined;
    server.use(
      http.post(`${SITE}/backend/customers`, async ({ request }) => {
        sent = await request.formData();
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    const user = userEvent.setup();
    render(<RegisterForm />);
    await user.type(screen.getByLabelText("First name"), "Ada");
    await user.type(screen.getByLabelText("Last name"), "Obi");
    await user.type(screen.getByLabelText("Email address"), "Ada@Example.com");
    await user.type(screen.getByLabelText("Phone number"), "+2348012345678");
    await user.type(screen.getByLabelText("Password"), "A-good-Passw0rd!");
    await user.type(screen.getByLabelText("Confirm password"), "A-good-Passw0rd!");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/verify-email?email=ada%40example.com"));
    expect(sent?.get("email")).toBe("ada@example.com");
    expect(sent?.get("password")).toBe("A-good-Passw0rd!");
  });

  it("shows the backend's password rule on the password field", async () => {
    server.use(http.post(`${SITE}/backend/customers`, () => HttpResponse.json({ password: ["This password is too common."] }, { status: 400 })));
    const user = userEvent.setup();
    render(<RegisterForm />);
    await user.type(screen.getByLabelText("First name"), "Ada");
    await user.type(screen.getByLabelText("Last name"), "Obi");
    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.type(screen.getByLabelText("Phone number"), "+2348012345678");
    await user.type(screen.getByLabelText("Password"), "password1");
    await user.type(screen.getByLabelText("Confirm password"), "password1");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("This password is too common.")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});

describe("SignInForm states", () => {
  it("explains a locked account and offers a reset instead of waiting", async () => {
    server.use(
      http.post(`${SITE}/api/auth/login`, () =>
        HttpResponse.json({ code: "account_locked", detail: "Too many sign-in attempts. Try again in 14 minutes, or reset your password." }, { status: 429 }),
      ),
    );
    const user = userEvent.setup();
    render(<SignInForm />);
    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "pw");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("14 minutes");
    expect(screen.getByRole("link", { name: "Reset password" })).toHaveAttribute("href", "/forgot-password");
  });

  it("switches to a recovery code and sends it as the second factor", async () => {
    const bodies: Record<string, string>[] = [];
    server.use(
      http.post(`${SITE}/api/auth/login`, async ({ request }) => {
        const body = (await request.json()) as Record<string, string>;
        bodies.push(body);
        return body.otp ? HttpResponse.json({ first_name: "Ada" }) : HttpResponse.json({ code: "mfa_required", detail: "x" }, { status: 401 });
      }),
    );
    const user = userEvent.setup();
    render(<SignInForm next="/account" />);
    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "pw");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await user.click(await screen.findByRole("button", { name: "Use a recovery code instead" }));
    await user.type(screen.getByLabelText("Recovery code"), "4f9a2-c71e0");
    await user.click(screen.getByRole("button", { name: "Verify" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/account"));
    expect(bodies.at(-1)?.otp).toBe("4f9a2-c71e0");
  });

  it("shows and hides the password", async () => {
    const user = userEvent.setup();
    render(<SignInForm />);
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
  });
});

describe("RegisterForm phone", () => {
  it("joins the chosen country code to a local number", async () => {
    const { fullPhone } = await import("./register-form");
    expect(fullPhone("+234", "0801 234 5678")).toBe("+2348012345678");
    expect(fullPhone("+234", "+447700900123")).toBe("+447700900123");
  });
});

describe("ForgotPasswordForm", () => {
  it("moves to the code step even when the backend says the email is unknown", async () => {
    server.use(http.post(`${SITE}/backend/request-password-reset`, () => HttpResponse.json({ detail: "User not found." }, { status: 404 })));
    const user = userEvent.setup();
    render(<ForgotPasswordForm />);
    await user.type(screen.getByLabelText("Email address"), "nobody@example.com");
    await user.click(screen.getByRole("button", { name: "Send reset code" }));
    expect(await screen.findByText(/If that address has an account/)).toBeInTheDocument();
    expect(screen.queryByText(/not found/i)).not.toBeInTheDocument();
  });

  it("changes the password with the code and confirms", async () => {
    let sent: unknown;
    server.use(
      http.post(`${SITE}/backend/request-password-reset`, () => HttpResponse.json({ detail: "sent" })),
      http.post(`${SITE}/backend/change_password`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ detail: "ok" });
      }),
    );
    const user = userEvent.setup();
    render(<ForgotPasswordForm />);
    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.click(screen.getByRole("button", { name: "Send reset code" }));
    await user.type(await screen.findByLabelText("Reset code"), "123456");
    await user.type(screen.getByLabelText("New password"), "Brand-new-Pass-9172");
    await user.click(screen.getByRole("button", { name: "Save new password" }));
    expect(await screen.findByText("Password changed")).toBeInTheDocument();
    expect(sent).toEqual({ email: "ada@example.com", code: "123456", new_password: "Brand-new-Pass-9172" });
  });

  it("rejects a malformed code before calling the backend", async () => {
    server.use(http.post(`${SITE}/backend/request-password-reset`, () => HttpResponse.json({})));
    const user = userEvent.setup();
    render(<ForgotPasswordForm />);
    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.click(screen.getByRole("button", { name: "Send reset code" }));
    await user.type(await screen.findByLabelText("Reset code"), "12");
    await user.click(screen.getByRole("button", { name: "Save new password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter the 6-digit code");
  });
});

describe("SignInForm second step", () => {
  it("asks for an authenticator code, then signs in with it", async () => {
    const bodies: Record<string, string>[] = [];
    server.use(
      http.post(`${SITE}/api/auth/login`, async ({ request }) => {
        const body = (await request.json()) as Record<string, string>;
        bodies.push(body);
        return body.otp ? HttpResponse.json({ first_name: "Ada" }) : HttpResponse.json({ code: "mfa_required", detail: "x" }, { status: 401 });
      }),
    );
    const user = userEvent.setup();
    render(<SignInForm next="/account" />);
    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "pw");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    const code = await screen.findByLabelText("Authenticator code");
    expect(push).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Verify" }));
    expect(await screen.findByText("Enter the code from your authenticator app")).toBeInTheDocument();
    // The sixth digit submits on its own.
    await user.type(code, "123456");
    await waitFor(() => expect(push).toHaveBeenCalledWith("/account"));
    expect(bodies.at(-1)?.otp).toBe("123456");
  });

  it("sends staff who still need to enrol to the security page", async () => {
    server.use(http.post(`${SITE}/api/auth/login`, () => HttpResponse.json({ first_name: "Ada", mfa_enrolment_required: true })));
    const user = userEvent.setup();
    render(<SignInForm next="/portal" />);
    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "pw");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/account/security"));
  });

  it("shows a wrong-code message and keeps the field", async () => {
    server.use(http.post(`${SITE}/api/auth/login`, () => HttpResponse.json({ code: "mfa_invalid", detail: "That code isn't valid." }, { status: 401 })));
    const user = userEvent.setup();
    render(<SignInForm />);
    await user.type(screen.getByLabelText("Email address"), "ada@example.com");
    await user.type(screen.getByLabelText("Password"), "pw");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await user.type(await screen.findByLabelText("Authenticator code"), "000000");
    expect(await screen.findByText("That code isn't valid.")).toBeInTheDocument();
    expect(screen.getByLabelText("Authenticator code")).toBeInTheDocument();
  });
});

describe("VerifyEmailForm", () => {
  it("submits on the sixth digit and holds off resending for a minute", async () => {
    let sent: unknown;
    server.use(
      http.post(`${SITE}/backend/verify-registration`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ detail: "ok" });
      }),
      http.post(`${SITE}/backend/resend-verify-registration`, () => HttpResponse.json({ detail: "ok" })),
    );
    const user = userEvent.setup();
    render(<VerifyEmailForm email="ada@example.com" />);
    expect(screen.getByText("ada@example.com")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "send a new code" }));
    expect(await screen.findByText(/in 1:00|in 0:5\d/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "send a new code" })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Confirmation code"), "482190");
    expect(await screen.findByText("Email confirmed")).toBeInTheDocument();
    expect(sent).toEqual({ email: "ada@example.com", registration_token: "482190" });
  });
});
