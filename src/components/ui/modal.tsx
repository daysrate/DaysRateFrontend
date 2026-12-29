"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * The house dialog. One header (optional icon tile, title, one-line
 * description, ×), a body that is the only part that scrolls, and a footer
 * of right-aligned actions with the primary one last. A bottom sheet on
 * phones, centred from `sm` up.
 *
 * Use it to confirm something that costs money or can't be undone, for a
 * short choice that blocks the next step, or for a small form (2 to 5
 * fields). Long forms and multi-step flows belong on a page; success
 * messages are shown inline. Never open one dialog on top of another:
 * replace the first with the second.
 */

const SIZES = {
  sm: "sm:max-w-[448px]",
  md: "sm:max-w-[512px]",
  lg: "sm:max-w-[672px]",
  xl: "sm:max-w-[896px]",
} as const;

/** The way out: Back, Cancel, or Done when there's nothing to confirm. */
export const MODAL_CANCEL =
  "inline-flex h-9 items-center rounded-lg px-3 text-[13px] font-semibold text-ink hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue disabled:opacity-50";

/** The one primary action, named for its result ("Continue to payment", not "OK"). */
export const MODAL_PRIMARY =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-brand-blue px-4 text-[13px] font-bold text-white transition-colors hover:bg-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue disabled:cursor-not-allowed disabled:opacity-70";

/** The primary action when it destroys something that can't be recovered. */
export const MODAL_DANGER =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-destructive px-4 text-[13px] font-bold text-white transition-colors hover:bg-destructive/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-destructive disabled:cursor-not-allowed disabled:opacity-70";

type Props = {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  /** A small line above the title, e.g. "You're leaving Days Rate". */
  eyebrow?: React.ReactNode;
  icon?: LucideIcon;
  /** Accessible name when there is no title. */
  label?: string;
  footer?: React.ReactNode;
  size?: keyof typeof SIZES;
  /** While a request is in flight the dialog can't be closed. Disable the footer buttons too. */
  busy?: boolean;
  /** Makes the whole dialog a form: a submit button in the footer submits the body's fields, and Enter works. */
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  className?: string;
  bodyClassName?: string;
  children?: React.ReactNode;
};

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
const TEXT_FIELD =
  'input:not([disabled]):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]),textarea:not([disabled])';

export function Modal({ open, onClose, ...rest }: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!open || !mounted) return null;
  return createPortal(<Panel onClose={onClose} {...rest} />, document.body);
}

function Panel({
  onClose,
  title,
  description,
  eyebrow,
  icon: Icon,
  label,
  footer,
  size = "md",
  busy = false,
  onSubmit,
  className,
  bodyClassName,
  children,
}: Omit<Props, "open">) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [more, setMore] = useState(false);
  const hasHeader = !!(title || Icon);

  // Read busy and onClose through refs so the listeners below are attached once.
  const busyRef = useRef(busy);
  const closeRef = useRef(onClose);
  busyRef.current = busy;
  closeRef.current = onClose;
  const close = useCallback(() => {
    if (!busyRef.current) closeRef.current();
  }, []);

  // Focus in on open, back to the opener on close; lock the page behind.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const field = panel?.querySelector<HTMLElement>(TEXT_FIELD);
    (field ?? panel)?.focus();
    const { overflow, paddingRight } = document.body.style;
    const gap = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = "hidden";
    if (gap > 0) document.body.style.paddingRight = `${gap}px`;
    return () => {
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
      if (opener && document.contains(opener)) opener.focus();
    };
  }, []);

  // Escape closes; Tab stays inside the dialog.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = [
        ...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE),
      ].filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      if (!items.length) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (
        e.shiftKey &&
        (document.activeElement === first ||
          document.activeElement === panelRef.current)
      ) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close]);

  // Scroll hints: a shadow under the header once scrolled, above the footer while there's more.
  const measure = useCallback(() => {
    const b = bodyRef.current;
    if (!b) return;
    setScrolled(b.scrollTop > 0);
    setMore(b.scrollTop + b.clientHeight < b.scrollHeight - 1);
  }, []);
  useEffect(() => {
    measure();
    const b = bodyRef.current;
    if (!b || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(b);
    if (b.firstElementChild) ro.observe(b.firstElementChild);
    return () => ro.disconnect();
  }, [measure]);

  const shell = "flex min-h-0 flex-1 flex-col";

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6">
      <div
        aria-hidden="true"
        onClick={close}
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] motion-safe:animate-in motion-safe:fade-in motion-safe:duration-200"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : label}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cn(
          "relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-[16px] bg-white shadow-2xl outline-none sm:max-h-[88vh] sm:rounded-[16px]",
          "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-6 motion-safe:duration-300 motion-safe:ease-out sm:motion-safe:slide-in-from-bottom-2 sm:motion-safe:zoom-in-97",
          SIZES[size],
          className,
        )}
      >
        {(() => {
          const inner = (
            <>
              {hasHeader ? (
                <div
                  className={cn(
                    "flex items-start gap-3 border-b px-5 py-4 transition-[border-color,box-shadow] sm:px-6",
                    scrolled
                      ? "border-slate-200 shadow-[0_6px_12px_-8px_rgb(15_23_42/0.18)]"
                      : "border-slate-100",
                  )}
                >
                  {Icon && (
                    <span
                      aria-hidden="true"
                      className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-50 ring-1 ring-slate-200"
                    >
                      <Icon className="size-4 text-brand-blue" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    {eyebrow && (
                      <p className="mb-0.5 text-[11px] font-semibold uppercase tracking-wider text-cool-grey">
                        {eyebrow}
                      </p>
                    )}
                    {title && (
                      <h2
                        id={titleId}
                        className="text-base leading-snug font-semibold text-ink"
                      >
                        {title}
                      </h2>
                    )}
                    {description && (
                      <p
                        id={descId}
                        className="mt-1 text-[13px] leading-relaxed text-slate-500"
                      >
                        {description}
                      </p>
                    )}
                  </div>
                  <CloseButton onClick={close} busy={busy} />
                </div>
              ) : (
                <div className="absolute top-3 right-3 z-10">
                  <CloseButton onClick={close} busy={busy} />
                </div>
              )}

              <div
                ref={bodyRef}
                onScroll={measure}
                className={cn(
                  "no-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5",
                  bodyClassName,
                )}
              >
                {children}
              </div>

              {footer && (
                <div
                  className={cn(
                    "flex flex-wrap items-center justify-end gap-2 border-t bg-slate-50/60 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[border-color,box-shadow] sm:px-6",
                    more
                      ? "border-slate-200 shadow-[0_-6px_12px_-8px_rgb(15_23_42/0.18)]"
                      : "border-slate-100",
                  )}
                >
                  {footer}
                </div>
              )}
            </>
          );
          return onSubmit ? (
            <form noValidate onSubmit={onSubmit} className={shell}>
              {inner}
            </form>
          ) : (
            <div className={shell}>{inner}</div>
          );
        })()}
      </div>
    </div>
  );
}

function CloseButton({
  onClick,
  busy,
}: {
  onClick: () => void;
  busy: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-label="Close"
      className="-mt-1 -mr-1.5 flex size-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-brand-blue disabled:opacity-40"
    >
      <X className="size-4" aria-hidden="true" />
    </button>
  );
}
