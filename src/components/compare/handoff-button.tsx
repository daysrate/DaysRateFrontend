"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { ExternalLink, Loader2, LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Modal, MODAL_CANCEL, MODAL_PRIMARY } from "@/components/ui/modal";
import { track } from "@/lib/analytics";
import { ApiError } from "@/lib/api/client";
import { createHandoff, handoffRedirectUrl } from "@/lib/api/endpoints";
import { formatDateTime, formatMoney, formatRate } from "@/lib/format";

const HANDOFF_ERRORS: Record<string, string> = {
  quote_expired: "This quotation has expired. Refresh to see current rates.",
  result_expired: "These results are too old to use. Refresh to see current rates.",
  provider_unverified: "This provider is not currently verified, so we can't send you there.",
  provider_mismatch: "This quotation no longer belongs to that provider. Refresh to see current rates.",
  quotation_mismatch: "This quotation has changed since you searched. Refresh to see current rates.",
  invalid_destination: "This provider has no secure website on record.",
  delivery_unsupported: "This provider's quote doesn't cover that delivery method.",
  reference_rate: "This is a reference rate — there is no provider to continue with.",
};

/** Defence in depth: the backend builds the URL, but never navigate to anything but https. */
export function isSafeDestination(url: string): boolean {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

type Props = {
  resultId: number;
  rank: number;
  /** Campaign code from the landing URL, if any; the backend ignores unknown ones. */
  campaign?: string;
  providerName: string;
  /** What the comparison said would arrive; repeated on the hand-off screen. */
  netPayout?: string;
  receiveCurrency?: string;
  indicative?: boolean;
  disabled?: boolean;
  onExpired?: () => void;
  navigate?: (url: string) => void;
  /** The quote behind the payout, repeated line by line before leaving. */
  details?: {
    sendAmount: string;
    sendCurrency: string;
    fees: string;
    rate: string | null;
    delivery: string;
    publishedAt: string;
    validUntil: string;
    best: boolean;
  };
};

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className="text-cool-grey">{label}</dt>
      <dd className="figures text-right font-medium text-ink">{children}</dd>
    </div>
  );
}

/**
 * "Go to provider" opens a short hand-off screen first: it repeats what the
 * comparison showed and says plainly that the provider, not Days Rate,
 * takes the money. Only "Continue" records the hand-off and leaves.
 */
export function HandoffButton({ resultId, rank, providerName, campaign, netPayout, receiveCurrency, indicative, disabled, onExpired, navigate, details }: Props) {
  const [open, setOpen] = useState(false);
  const mutation = useMutation({
    mutationFn: async () => {
      const handoff = await createHandoff({
        comparison_result: resultId,
        channel: "WEB",
        ...(campaign ? { campaign } : {}),
      });
      // The browser goes through Days Rate's own redirect link (which records
      // the visit); the provider URL is still checked as defence in depth.
      const target = handoffRedirectUrl(handoff.reference);
      if (!target || !isSafeDestination(handoff.destination_url)) {
        throw new ApiError(0, { code: "invalid_destination" }, "unsafe destination");
      }
      return { ...handoff, target };
    },
    onSuccess: ({ reference, target }) => {
      track("provider_cta_clicked", { rank, click_id: reference });
      (navigate ?? ((url: string) => window.location.assign(url)))(target);
    },
    onError: (error) => {
      const code = error instanceof ApiError ? (error.code ?? String(error.status)) : "network";
      track("provider_cta_failed", { rank, code });
      if (code === "quote_expired" || code === "result_expired") onExpired?.();
    },
  });

  const errorCode = mutation.error instanceof ApiError ? mutation.error.code : undefined;
  const errorMessage = mutation.isError
    ? (errorCode && HANDOFF_ERRORS[errorCode]) ?? "We couldn't open this provider right now. Please try again."
    : null;

  return (
    <div className="space-y-2">
      <Button
        className="h-10 w-full bg-brand-blue px-4 font-semibold text-white hover:bg-navy sm:w-auto lg:w-full"
        disabled={disabled || mutation.isPending || mutation.isSuccess}
        onClick={() => {
          mutation.reset();
          setOpen(true);
        }}
        aria-label={`Go to ${providerName} (opens provider's website)`}
      >
        {mutation.isSuccess ? "Opening…" : "Go to provider"}
      </Button>
      {errorMessage && !open && (
        <p role="alert" className="max-w-56 text-sm text-destructive">
          {errorMessage}
        </p>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        busy={mutation.isPending}
        size="md"
        icon={LogOut}
        eyebrow="You're leaving Days Rate"
        title={`Continue to ${providerName}`}
        description={`You'll finish on ${providerName}'s own site. They take payment and send the money; Days Rate never sees or holds it.`}
        footer={
          <>
            <button type="button" className={MODAL_CANCEL} onClick={() => setOpen(false)} disabled={mutation.isPending}>
              Back to results
            </button>
            <button type="button" className={MODAL_PRIMARY} onClick={() => mutation.mutate()} disabled={mutation.isPending || mutation.isSuccess || errorCode === "quote_expired" || errorCode === "result_expired"}>
              {mutation.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <ExternalLink className="size-4" aria-hidden="true" />}
              {mutation.isSuccess ? "Opening provider…" : `Continue to ${providerName}`}
            </button>
          </>
        }
      >
        <div className="space-y-5">
          {netPayout && receiveCurrency && (
            <dl className="divide-y divide-line rounded-lg border border-line px-4 text-sm">
              {details && (
                <>
                  <Detail label="You send">{formatMoney(details.sendAmount, details.sendCurrency)}</Detail>
                  <Detail label="Fees">{formatMoney(details.fees, details.sendCurrency)}</Detail>
                  {details.rate && (
                    <Detail label="Rate">
                      1 {details.sendCurrency} = {formatRate(details.rate)} {receiveCurrency}
                    </Detail>
                  )}
                  <Detail label="Delivery">
                    <span className="font-sans">{details.delivery}</span>
                  </Detail>
                  <Detail label="Quote published">
                    <span className="font-sans">
                      <time dateTime={details.publishedAt}>{formatDateTime(details.publishedAt)}</time> · valid until{" "}
                      <time dateTime={details.validUntil}>{formatDateTime(details.validUntil)}</time>
                    </span>
                  </Detail>
                </>
              )}
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="flex items-center gap-2 font-medium text-ink">
                  Recipient gets
                  {details?.best && <span className="rounded bg-pale-gold px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-gold-deep">BEST PAYOUT</span>}
                </dt>
                <dd className="figures text-right text-xl font-semibold text-navy">{formatMoney(netPayout, receiveCurrency)}</dd>
              </div>
            </dl>
          )}
          <ol className="space-y-3 text-sm">
            {[
              [`${providerName} confirms the final rate`, indicative ? "This is an indicative quote. If their rate differs, they must show you before you pay." : "If their rate differs from this quote, they must show you before you pay."],
              ["You verify and pay on their site", "Expect an identity check on your first transfer."],
              ["They deliver the money", `Track it with ${providerName}.`],
            ].map(([title, body], i) => (
              <li key={title} className="flex gap-3">
                <span className="figures flex size-6 shrink-0 items-center justify-center rounded-full bg-pale-blue text-xs font-semibold text-brand-blue">{i + 1}</span>
                <span>
                  <span className="block font-medium text-ink">{title}</span>
                  <span className="text-cool-grey">{body}</span>
                </span>
              </li>
            ))}
          </ol>
          {errorMessage && (
            <p role="alert" className="text-sm text-destructive">
              {errorMessage}
            </p>
          )}
          <p className="text-[11px] leading-relaxed text-cool-grey">
            Days Rate Inc. is a comparison service, not a bank, broker or money transmitter. Your contract is with {providerName}. If {providerName} pays us
            for this referral, it does not change the ranking you saw.
          </p>
        </div>
      </Modal>
    </div>
  );
}
