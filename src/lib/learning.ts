"use client";

import { useSyncExternalStore } from "react";

/**
 * Bookmarks and progress for website readers. The website has no accounts,
 * so these stay in this browser; signed-in app users have the account
 * version (me/academy/…).
 */
export type SavedItem = { href: string; title: string };
export type Progress = { title: string; percent: number; at: number };
export type Learning = { saved: SavedItem[]; progress: Record<string, Progress> };

const KEY = "daysrate-learning";
const EMPTY: Learning = { saved: [], progress: {} };
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cached: Learning = EMPTY;

function read(): Learning {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cached; // storage blocked: keep this visit's copy in memory
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    const data = JSON.parse(raw ?? "null") as Partial<Learning> | null;
    cached = { saved: Array.isArray(data?.saved) ? data.saved : [], progress: data?.progress ?? {} };
  } catch {
    cached = EMPTY;
  }
  return cached;
}

function write(next: Learning) {
  cached = next;
  const raw = JSON.stringify(next);
  try {
    window.localStorage.setItem(KEY, raw);
    cachedRaw = raw;
  } catch {
    // Not saved for next time, but still works on this page.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export const useLearning = () => useSyncExternalStore(subscribe, read, () => EMPTY);

export function toggleSaved(item: SavedItem) {
  const data = read();
  const has = data.saved.some((s) => s.href === item.href);
  write({ ...data, saved: has ? data.saved.filter((s) => s.href !== item.href) : [item, ...data.saved].slice(0, 200) });
}

/** Progress only moves forward, as it does on the server. */
export function recordProgress(slug: string, title: string, percent: number) {
  const data = read();
  const before = data.progress[slug];
  if (before && before.percent >= percent) return;
  write({ ...data, progress: { ...data.progress, [slug]: { title, percent, at: Date.now() } } });
}
