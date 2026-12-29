import { signedInProxy } from "@/lib/auth/proxy";

/**
 * Signed-in pass-through for the institution portal. Only the
 * institution-facing resources are reachable (never platform-admin).
 */
const ALLOWED_ROOTS = new Set(["institutions", "branches"]);

const forward = signedInProxy({ allow: (path) => ALLOWED_ROOTS.has(path[0]) });

export { forward as GET, forward as POST, forward as PATCH, forward as PUT, forward as DELETE };
