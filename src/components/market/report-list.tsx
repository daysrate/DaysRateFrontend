import Link from "next/link";

import type { MarketReport } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { REPORT_KIND_LABELS } from "@/lib/market";

export const formatPeriod = (start: string, end: string) => (start === end ? formatDate(start) : `${formatDate(start)} to ${formatDate(end)}`);

export function ReportList({ reports }: { reports: MarketReport[] }) {
  return (
    <ul className="divide-y divide-border rounded-xl border border-border bg-white">
      {reports.map((r) => (
        <li key={r.slug} className="relative p-5 hover:bg-pale-blue/50">
          <h3 className="font-semibold text-navy">
            <Link href={`/market-insights/reports/${r.slug}`} className="after:absolute after:inset-0">
              {r.title}
            </Link>
          </h3>
          <p className="mt-1 text-sm text-ink">{r.summary}</p>
          <p className="mt-2 text-sm text-cool-grey">
            {REPORT_KIND_LABELS[r.kind]} · Covers {formatPeriod(r.period_start, r.period_end)} · Published {formatDate(r.published_at)}
          </p>
        </li>
      ))}
    </ul>
  );
}
