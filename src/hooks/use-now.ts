"use client";

import { useEffect, useState } from "react";

/**
 * Re-renders on an interval so "updated 3 min ago" and expiry labels keep
 * telling the truth while a results page stays open.
 */
export function useNow(intervalMs = 15_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
