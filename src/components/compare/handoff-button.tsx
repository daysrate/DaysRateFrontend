"use client";

import { useMutation } from "@tanstack/react-query";
import { ExternalLink, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { ApiError } from "@/lib/api/client";
import { createHandoff } from "@/lib/api/endpoints";

const HANDOFF_ERRORS: Record<string, string> = {
  quote_expired: "This quotation has expired. Refresh to see current rates.",
  result_expired: "These results are too old to use. Refresh to see current rates.",
  provider_unverified: "This provider is not currently verified, so we can't send you there.",
  invalid_destination: "This provider has no secure website on record.",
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
  providerName: string;
  disabled?: boolean;
  onExpired?: () => void;
  navigate?: (url: string) => void;
};

export function HandoffButton({ resultId, rank, providerName, disabled, onExpired, navigate }: Props) {
  const mutation = useMutation({
    mutationFn: async () => {
      const handoff = await createHandoff(resultId);
      if (!isSafeDestination(handoff.destination_url)) {
        throw new ApiError(0, { code: "invalid_destination" }, "unsafe destination");
      }
      return handoff;
    },
    onSuccess: ({ click_id, destination_url }) => {
      track("provider_cta_clicked", { rank, click_id });
      (navigate ?? ((url: string) => window.location.assign(url)))(destination_url);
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
        className="h-11 w-full bg-brand-blue text-white hover:bg-navy sm:w-auto sm:px-5"
        disabled={disabled || mutation.isPending || mutation.isSuccess}
        onClick={() => mutation.mutate()}
        aria-label={`Go to ${providerName} (opens provider's website)`}
      >
        {mutation.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ExternalLink aria-hidden="true" />}
        {mutation.isSuccess ? "Opening provider…" : "Go to provider"}
      </Button>
      {errorMessage && (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
