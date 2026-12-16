import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <p className="text-sm font-semibold text-brand-blue">404</p>
      <h1 className="mt-2 text-3xl font-semibold text-navy">Page not found</h1>
      <p className="mt-3 text-cool-grey">The page you&apos;re looking for doesn&apos;t exist or has moved.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/compare" className={buttonVariants({ size: "lg" })}>
          Compare rates
        </Link>
        <Link href="/" className={buttonVariants({ size: "lg", variant: "outline" })}>
          Go to homepage
        </Link>
      </div>
    </div>
  );
}
