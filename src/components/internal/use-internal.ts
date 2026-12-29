"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { internal, PortalError } from "@/lib/portal/api";
import type { Page, StaffRoles } from "@/lib/internal/types";

export const useStaffRoles = () => useQuery({ queryKey: ["staff-roles"], queryFn: () => internal<StaffRoles>("GET", "me/staff-roles"), staleTime: 60_000 });

export const rowsOf = <T,>(page: Page<T> | undefined): T[] => (Array.isArray(page) ? page : (page?.results ?? []));

export const when = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");
export const day = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");

/** POST to a staff action, then reload what is on screen. Returns whether it worked; the message of a refusal is kept in `error`. */
export function useAct(reload: () => Promise<unknown>, method: "POST" | "PATCH" = "POST") {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function act(path: string, body: unknown): Promise<boolean> {
    setError(null);
    setBusy(true);
    try {
      await internal(method, path, body);
      await reload();
      return true;
    } catch (e) {
      setError(e instanceof PortalError ? e.message : "Something went wrong. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { act, error, busy };
}
