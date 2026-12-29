// Pages with their own full-screen chrome hide the public header, footer
// and tutorial: the sign-in split layout and an institution's workspace
// (which has its own side menu). The portal's institution list and
// registration keep the public chrome.
const AUTH_PREFIXES = ["/sign-in", "/register", "/verify-email", "/forgot-password"];

export function hasOwnChrome(pathname: string): boolean {
  if (AUTH_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return true;
  return /^\/portal\/\d+(\/|$)/.test(pathname);
}
