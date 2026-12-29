"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ShieldAlert, Smartphone } from "lucide-react";

import { formatAge, formatDate } from "@/lib/format";
import { me } from "@/lib/portal/api";
import type { CorridorValues } from "./corridor-fields";
import { RateAlerts } from "./rate-alerts";
import type { CurrencyOption } from "./types";
import { Watchlist } from "./watchlist";

/** The watchlist and alerts together, so a watched transfer can start an alert. */
export function AccountLists({ currencies, defaults }: { currencies: CurrencyOption[]; defaults: CorridorValues }) {
  const [draft, setDraft] = useState<CorridorValues | null>(null);
  return (
    <>
      <Watchlist currencies={currencies} defaults={defaults} onSetAlert={(v) => setDraft({ ...v })} />
      <RateAlerts currencies={currencies} defaults={defaults} draft={draft} />
    </>
  );
}

type Device = { platform: string; platform_label: string; created_at: string; last_seen_at: string };

/** Which phones get alert notifications. Phones are added by signing in to the mobile app. */
export function PhoneCard() {
  const devices = useQuery({ queryKey: ["me", "push-devices"], queryFn: () => me<Device[]>("GET", "push-devices") });
  return (
    <section id="phone" aria-labelledby="phone-heading" className="scroll-mt-24 rounded-xl border border-line bg-white p-5">
      <h2 id="phone-heading" className="flex items-center gap-2 font-semibold text-navy">
        <Smartphone className="size-4 text-brand-blue" aria-hidden="true" />
        Get alerts on your phone
      </h2>
      <p className="mt-2 text-sm text-ink">
        Alerts are sent as notifications in the Days Rate mobile app, signed in with this account. Email alerts aren&apos;t available yet; on the web, a
        reached alert shows here.
      </p>
      {devices.isSuccess &&
        (devices.data.length ? (
          <ul className="mt-3 space-y-2">
            {devices.data.map((d) => (
              <li key={`${d.platform}-${d.created_at}`} className="rounded-lg bg-surface px-3 py-2 text-sm">
                <span className="font-medium text-navy">{d.platform_label} phone</span>
                <span className="block text-xs text-cool-grey">
                  Connected {formatDate(d.created_at)} · last active <time dateTime={d.last_seen_at}>{formatAge(d.last_seen_at)}</time>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 rounded-lg bg-surface px-3 py-2 text-sm text-cool-grey">No phone connected yet. Sign in to the mobile app to get alerts.</p>
        ))}
    </section>
  );
}

/** A nudge to turn on two-step sign-in, shown only while it's off. */
export function TwoStepTip() {
  const [off, setOff] = useState(false);
  useEffect(() => {
    let live = true;
    fetch("/api/mfa/status", { headers: { Accept: "application/json" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((s: { enrolled?: boolean } | null) => live && setOff(s?.enrolled === false))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  if (!off) return null;
  return (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-gold/40 bg-pale-gold px-4 py-3 text-sm text-ink">
      <ShieldAlert className="size-5 shrink-0 text-gold-deep" aria-hidden="true" />
      <span className="flex-1">Protect your account with two-step sign-in. It takes about a minute with an authenticator app.</span>
      <Link href="/account/security" className="font-semibold text-brand-blue hover:text-navy">
        Turn it on →
      </Link>
    </div>
  );
}
