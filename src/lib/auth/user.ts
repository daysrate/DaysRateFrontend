import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { ACCESS_COOKIE, REFRESHED_COOKIE, callBackend, userIdFromAccessToken } from "./session";

export type AccountUser = {
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string | null;
  is_user_verified: boolean;
  /** Privileged account that must set up two-step verification before anything else. */
  mfa_setup_required?: boolean;
};

/**
 * The signed-in user for a server component, or null when the access token is
 * missing, expired or rejected. Callers send null to /api/auth/refresh, which
 * either renews the session or sends the visitor to sign in.
 */
export async function getCurrentUser(): Promise<AccountUser | null> {
  const token = (await cookies()).get(ACCESS_COOKIE)?.value;
  if (!token) return null;
  const id = userIdFromAccessToken(token);
  if (id === null) return null;
  const { status, body } = await callBackend(`customers/${id}`, { method: "GET", token });
  if (status === 403 && (body as { code?: unknown } | null)?.code === "mfa_required") {
    const mfa = await callBackend("mfa/status", { method: "GET", token });
    const m = mfa.body as { email?: string; first_name?: string; required?: boolean; enrolled?: boolean } | null;
    if (mfa.status === 200 && m?.required && !m.enrolled) {
      return { first_name: m.first_name ?? "", last_name: "", email: m.email ?? "", phone_number: null, is_user_verified: true, mfa_setup_required: true };
    }
    return null;
  }
  if (status !== 200 || !body || typeof body !== "object") return null;
  const u = body as Record<string, unknown>;
  return {
    first_name: String(u.first_name ?? ""),
    last_name: String(u.last_name ?? ""),
    email: String(u.email ?? ""),
    phone_number: typeof u.phone_number === "string" ? u.phone_number : null,
    is_user_verified: u.is_user_verified === true,
  };
}

/**
 * For gated server pages: returns the user, or redirects. An expired session is
 * renewed once via /api/auth/refresh; if that just happened and the user still
 * can't be loaded (suspended, deleted), go to sign-in instead of looping.
 */
export async function requireUser(nextPath: string): Promise<AccountUser> {
  const user = await getCurrentUser();
  if (user?.mfa_setup_required && !nextPath.startsWith("/account/security")) redirect("/account/security");
  if (user) return user;
  const justRefreshed = (await cookies()).get(REFRESHED_COOKIE)?.value === "1";
  redirect(justRefreshed ? `/sign-in?next=${encodeURIComponent(nextPath)}` : `/api/auth/refresh?next=${encodeURIComponent(nextPath)}`);
}
