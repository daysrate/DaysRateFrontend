import { cn } from "@/lib/utils";
import { STATUS_INFO, type InstitutionStatus } from "@/lib/portal/types";

const TONES = {
  neutral: "bg-muted text-ink",
  info: "bg-pale-blue text-brand-blue",
  good: "bg-green-100 text-green-800",
  warn: "bg-pale-gold text-gold-deep",
  bad: "bg-destructive/10 text-destructive",
} as const;

export function Pill({ tone = "neutral", children }: { tone?: keyof typeof TONES; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", TONES[tone])}>{children}</span>;
}

export function StatusPill({ status }: { status: InstitutionStatus }) {
  const info = STATUS_INFO[status] ?? { label: status, tone: "neutral" as const };
  return <Pill tone={info.tone}>{info.label}</Pill>;
}

export function Card({
  title,
  description,
  action,
  children,
  className,
}: {
  title?: string;
  description?: string;
  /** A link or button beside the title. */
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-xl border border-border bg-white p-5 sm:p-6", className)}>
      {title && (
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-navy">{title}</h2>
          {action}
        </div>
      )}
      {description && <p className="mt-1 text-sm text-cool-grey">{description}</p>}
      <div className={title ? "mt-4" : undefined}>{children}</div>
    </section>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "bad"; children: React.ReactNode }) {
  const cls = tone === "bad" ? "bg-destructive/10 text-destructive" : tone === "warn" ? "bg-pale-gold text-ink" : "bg-pale-blue text-navy";
  return (
    <p role={tone === "bad" ? "alert" : "status"} className={cn("rounded-lg px-3 py-2 text-sm", cls)}>
      {children}
    </p>
  );
}

export const slugify = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
