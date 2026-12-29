import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Eye, ShieldCheck, Smartphone, UserRound } from "lucide-react";

import { AccountLists, PhoneCard, TwoStepTip } from "@/components/account/account-lists";
import { AccountActions } from "@/components/auth/account-actions";
import { StaffLink } from "@/components/internal/staff-link";
import { getCurrencies } from "@/lib/api/endpoints";
import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };
export const dynamic = "force-dynamic";

const SECTIONS = [
  { href: "#watchlist", label: "Watchlist", icon: Eye },
  { href: "#alerts", label: "Rate alerts", icon: Bell },
  { href: "#phone", label: "Phone alerts", icon: Smartphone },
  { href: "/account/security", label: "Security", icon: ShieldCheck },
  { href: "#profile", label: "Profile", icon: UserRound },
];

export default async function AccountPage() {
  const user = await requireUser("/account");
  const name = `${user.first_name} ${user.last_name}`.trim();
  const currencies = (await getCurrencies().catch(() => [])).map((c) => ({ code: c.code, name: c.name }));
  const has = (code: string) => currencies.some((c) => c.code === code);
  const defaults = {
    send_amount: "1000",
    send_currency: has("USD") ? "USD" : (currencies[0]?.code ?? ""),
    receive_currency: has("NGN") ? "NGN" : (currencies[1]?.code ?? ""),
  };

  return (
    <>
      <div className="bg-navy text-white">
        <div className="container-page flex flex-wrap items-end justify-between gap-4 py-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gold">Your account</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">{user.first_name ? `Hello, ${user.first_name}` : "Your account"}</h1>
            <p className="mt-1 text-sm text-white/70">Your saved transfers and rate alerts.</p>
          </div>
          <Link href="/compare" className="rounded-lg bg-gold px-4 py-2.5 text-sm font-semibold text-navy hover:bg-gold-deep">
            Compare rates
          </Link>
        </div>
      </div>

      <div className="bg-surface">
        <div className="container-page grid grid-cols-[minmax(0,1fr)] gap-8 py-8 lg:grid-cols-[12rem_minmax(0,1fr)_18rem]">
          <nav aria-label="Account" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
            <ul className="no-scrollbar flex gap-1 overflow-x-auto lg:flex-col">
              {SECTIONS.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-ink hover:bg-white hover:text-navy"
                  >
                    <Icon className="size-4 text-cool-grey" aria-hidden="true" />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="min-w-0 space-y-10">
            <TwoStepTip />
            {currencies.length > 1 ? (
              <AccountLists currencies={currencies} defaults={defaults} />
            ) : (
              <p role="alert" className="rounded-xl border border-line bg-white p-5 text-sm text-cool-grey">
                Your watchlist and alerts are temporarily unavailable. Please try again in a moment.
              </p>
            )}
          </div>

          <aside className="space-y-4">
            <PhoneCard />
            <section id="profile" aria-labelledby="profile-heading" className="scroll-mt-24 rounded-xl border border-line bg-white p-5">
              <h2 id="profile-heading" className="font-semibold text-navy">
                Profile
              </h2>
              <dl className="mt-3 space-y-3 text-sm">
                <div>
                  <dt className="text-xs text-cool-grey">Name</dt>
                  <dd className="font-medium text-ink">{name || "Not set"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-cool-grey">Email</dt>
                  <dd className="break-all font-medium text-ink">{user.email}</dd>
                </div>
                <div>
                  <dt className="text-xs text-cool-grey">Phone</dt>
                  <dd className="font-medium text-ink">{user.phone_number ?? "Not set"}</dd>
                </div>
              </dl>
            </section>
            <Link
              href="/account/security"
              className="flex items-center gap-3 rounded-xl border border-line bg-white p-4 text-sm font-medium text-navy hover:border-brand-blue/40"
            >
              <ShieldCheck className="size-5 text-brand-blue" aria-hidden="true" />
              Two-step verification and security
            </Link>
            <StaffLink />
            <AccountActions />
          </aside>
        </div>
      </div>
    </>
  );
}
