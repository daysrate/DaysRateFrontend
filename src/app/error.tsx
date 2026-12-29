"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="bg-surface">
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-pale-gold text-gold-deep">
        <AlertTriangle className="size-6" aria-hidden="true" />
      </span>
      <h1 className="mt-4 text-3xl font-semibold text-navy">Something went wrong</h1>
      <p className="mt-3 text-cool-grey">
        This page couldn&apos;t be loaded. No rates are shown rather than risk showing out-of-date information.
      </p>
      {error.digest && <p className="mt-2 text-xs text-cool-grey">Reference: {error.digest}</p>}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button size="lg" onClick={reset} className="bg-brand-blue font-semibold hover:bg-navy">
          Try again
        </Button>
        <Link href="/" className={buttonVariants({ size: "lg", variant: "outline", className: "bg-white" })}>
          Go to homepage
        </Link>
      </div>
    </div>
    </div>
  );
}
