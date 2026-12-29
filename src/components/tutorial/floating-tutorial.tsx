"use client";

import { PlayCircle, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { tutorialsForPath } from "@/lib/tutorials";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "daysrate_tutorials_closed_v1";
const MAX_STORED = 100;

function readClosed(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function rememberClosed(path: string) {
  try {
    const next = [path, ...readClosed().filter((p) => p !== path)].slice(0, MAX_STORED);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: the card simply reopens next visit */
  }
}

export function FloatingTutorial() {
  const pathname = usePathname();
  const tutorials = tutorialsForPath(pathname);
  // null until the browser has been checked, so nothing flashes during hydration.
  const [open, setOpen] = useState<boolean | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  // Browsers only allow sound-on autoplay after a click, so start muted and
  // keep whatever the visitor picks (unmuting carries over to later videos).
  const [muted, setMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    setOpen(tutorialsForPath(pathname).length > 0 && !readClosed().includes(pathname));
    setActiveId(null);
  }, [pathname]);

  const active = tutorials.find((t) => t.id === activeId) ?? tutorials[0];
  const activeSrc = open ? active?.src : undefined;

  // One <video> element is reused so the mute choice survives; play each new source.
  useEffect(() => {
    if (activeSrc) videoRef.current?.play().catch(() => {});
  }, [activeSrc]);

  if (tutorials.length === 0 || open === null) return null;

  const playNext = () => {
    const i = tutorials.findIndex((t) => t.id === active.id);
    if (i < tutorials.length - 1) setActiveId(tutorials[i + 1].id);
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-navy px-4 py-2.5 text-sm font-medium text-white shadow-lg hover:bg-navy/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue motion-safe:animate-in motion-safe:fade-in"
      >
        <PlayCircle className="size-4" aria-hidden="true" />
        Watch tutorial
      </button>
    );
  }

  return (
    <section
      aria-label="Tutorial video"
      className="fixed bottom-4 right-4 z-40 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-border bg-white shadow-2xl motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4"
    >
      <div className="flex items-center justify-between gap-2 bg-navy px-3 py-2 text-white">
        <h2 className="truncate text-sm font-semibold">{active.title}</h2>
        <button
          type="button"
          aria-label="Close tutorial"
          onClick={() => {
            rememberClosed(pathname);
            setOpen(false);
          }}
          className="rounded p-1 hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      {/* Autoplays (muted until unmuted), advances when one ends, and is only mounted while open. */}
      <video
        ref={videoRef}
        className="aspect-video w-full bg-black"
        controls
        autoPlay
        muted={muted}
        preload="auto"
        playsInline
        src={active.src}
        onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
        onEnded={playNext}
      />
      {active.description && <p className="px-3 pt-2 text-xs text-cool-grey">{active.description}</p>}
      {tutorials.length > 1 && (
        <div className="flex flex-wrap gap-1.5 p-3">
          {tutorials.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveId(t.id)}
              aria-pressed={t.id === active.id}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs font-medium",
                t.id === active.id ? "border-navy bg-navy text-white" : "border-border text-ink hover:bg-muted",
              )}
            >
              {t.title}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
