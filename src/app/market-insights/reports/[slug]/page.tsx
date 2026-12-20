import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { Markdown } from "@/components/content/markdown";
import { Breadcrumb } from "@/components/content/page-parts";
import { DispersionText, FigureTiles, RegionTable } from "@/components/market/figures";
import { RateChart } from "@/components/market/rate-chart";
import { formatPeriod } from "@/components/market/report-list";
import { ApiError } from "@/lib/api/client";
import { getMarketReport } from "@/lib/api/endpoints";
import { formatDate, formatDateTimeUtc } from "@/lib/format";
import { RATE_TYPE_OPTIONS, REPORT_KIND_LABELS } from "@/lib/market";

const load = cache(async (slug: string) => {
  try {
    return await getMarketReport(slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const report = await load((await params).slug);
  return { title: report.title, description: report.summary, alternates: { canonical: `/market-insights/reports/${report.slug}` } };
}

export default async function ReportPage({ params }: Props) {
  const report = await load((await params).slug);
  return (
    <article className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6">
      <header className="max-w-3xl space-y-4">
        <Breadcrumb
          items={[
            { href: "/market-insights", label: "Market insights" },
            { href: "/market-insights/reports", label: "Reports" },
          ]}
        />
        <h1 className="text-3xl font-semibold tracking-tight text-navy sm:text-4xl">{report.title}</h1>
        <p className="text-lg text-cool-grey">{report.summary}</p>
        <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-3">
          <Fact label="Type">{REPORT_KIND_LABELS[report.kind]}</Fact>
          <Fact label="Period covered">{formatPeriod(report.period_start, report.period_end)}</Fact>
          <Fact label="Published">{formatDate(report.published_at)}</Fact>
        </dl>
      </header>

      <Markdown text={report.body} />

      {report.figures
        .filter((f) => f.summary.days_ok > 0)
        .map((f) => (
          <section key={`${f.pair}-${f.rate_class}`} className="space-y-5">
            <h2 className="text-xl font-semibold text-navy">
              {f.pair}: {RATE_TYPE_OPTIONS[f.rate_class].toLowerCase()}
            </h2>
            <FigureTiles summary={f.summary} rateType={f.rate_class} />
            {/* One day is a number, not a chart. */}
            {f.series.length > 1 && <RateChart series={f.series} label={`Daily ${f.pair} rates`} reference={f.rate_class === "REFERENCE"} />}
            {f.dispersion && <DispersionText data={f.dispersion} />}
            {f.regions && f.regions.length > 0 && <RegionTable regions={f.regions} />}
          </section>
        ))}

      <section aria-labelledby="sources" className="space-y-4 border-t border-border pt-8">
        <h2 id="sources" className="text-xl font-semibold text-navy">
          Sources and method
        </h2>
        <p className="max-w-3xl">{report.data_sources}</p>
        <Markdown text={report.methodology} />
        {report.data_through && (
          <p className="text-sm text-cool-grey">Figures calculated {formatDateTimeUtc(report.data_through)} and not changed since.</p>
        )}
      </section>
    </article>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-cool-grey">{label}</dt>
      <dd className="font-medium text-navy">{children}</dd>
    </div>
  );
}
