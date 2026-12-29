import { NextResponse, type NextRequest } from "next/server";

import { callBackend, isSameOrigin, setSessionCookies } from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return NextResponse.json({ detail: "Forbidden" }, { status: 403 });
  const input = (await req.json().catch(() => null)) as { email?: unknown; password?: unknown; otp?: unknown } | null;
  if (!input || typeof input.email !== "string" || typeof input.password !== "string") {
    return NextResponse.json({ detail: "Email and password are required." }, { status: 400 });
  }

  const { status, body } = await callBackend("token/obtain", {
    json: { email: input.email.trim().toLowerCase(), password: input.password, ...(typeof input.otp === "string" && input.otp.trim() ? { otp: input.otp.trim() } : {}) },
  });
  // Second-factor challenge: tell the form to ask for (or re-ask for) a code. Never a token.
  const challenge = body && typeof body === "object" ? (body as { code?: unknown }).code : undefined;
  if (status === 400 && (challenge === "mfa_required" || challenge === "mfa_invalid")) {
    return NextResponse.json(
      { code: challenge, detail: challenge === "mfa_required" ? "Enter the code from your authenticator app." : "That code isn't valid. Try the next one, or use a recovery code." },
      { status: 401 },
    );
  }
  // The backend refuses the correct password of an unconfirmed email address with no token.
  if (status === 403 && challenge === "email_unverified") {
    return NextResponse.json({ detail: "Confirm your email address to sign in.", code: "email_unverified" }, { status: 403 });
  }
  // Too many failed attempts for this address: say so, and for how long (the lock is temporary).
  if (status === 429 && challenge === "account_locked") {
    const wait = Number((body as { retry_after?: unknown }).retry_after);
    const minutes = Number.isFinite(wait) && wait > 0 ? Math.max(1, Math.ceil(wait / 60)) : null;
    return NextResponse.json(
      {
        code: "account_locked",
        detail: `Too many sign-in attempts. Try again in ${minutes ?? "a few"} minute${minutes === 1 ? "" : "s"}, or reset your password.`,
      },
      { status: 429 },
    );
  }
  if (status !== 200 || !body || typeof body !== "object") {
    // Pass the backend's own refusal (wrong credentials, suspended, throttled) through; never a token.
    return NextResponse.json(status === 429 ? { detail: "Too many attempts. Try again later." } : { detail: "Those details didn't match an account." }, {
      status: status === 429 ? 429 : status === 401 || status === 400 ? 401 : 502,
    });
  }

  const data = body as { access?: string; refresh?: string; is_user_verified?: boolean; is_user_ban?: boolean; first_name?: string; mfa_enrolment_required?: boolean };
  if (!data.access || !data.refresh) return NextResponse.json({ detail: "Sign-in is unavailable right now." }, { status: 502 });
  if (data.is_user_ban) return NextResponse.json({ detail: "This account has been suspended.", code: "suspended" }, { status: 403 });
  // Unverified accounts get no session on the website: they must confirm their email first.
  if (data.is_user_verified !== true) {
    return NextResponse.json({ detail: "Confirm your email address to sign in.", code: "email_unverified" }, { status: 403 });
  }

  const res = NextResponse.json({ first_name: data.first_name ?? "", mfa_enrolment_required: data.mfa_enrolment_required === true });
  setSessionCookies(res, { access: data.access, refresh: data.refresh });
  return res;
}
