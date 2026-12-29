import Image from "next/image";

import { cn } from "@/lib/utils";

/**
 * The official logo. `inverted` is the same logo for dark (navy)
 * backgrounds: the emblem in full colour and the wordmark in white.
 */
export function Logo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <Image
      src={inverted ? "/logo-white.png" : "/logo-header.png"}
      alt="Days Rate"
      width={900}
      height={135}
      priority={!inverted}
      className={cn("h-9 w-auto", className)}
    />
  );
}
