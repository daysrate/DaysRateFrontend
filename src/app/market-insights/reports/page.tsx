import type { Metadata } from "next";

import { Breadcrumb, Notice, Pager } from "@/components/content/page-parts";
import { FilterForm, FilterSelect } from "@/components/filters/filter-form";
import { ReportList } from "@/components/market/report-list";
import { getMarketReports } from "@/lib/api/endpoints";
import { REPORT_KINDS } from "@/lib/api/types";
import { REPORT_KIND_LABELS } from "@/lib/market";
import { choice, href, pageParam, type RawParams } from "@/lib/query-params";

export const metadata: Metadata = {
  title: "Market reports",
  description: "Daily and weekly summaries, currency pair analysis and research, each with its period, sources and method.",
};

const PATH = "/market-insights/reports";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const raw = await searchParams;
  const kind = choice(raw.kind, REPORT_KINDS);
  const page = pageParam(raw.page);
  const data = await getMarketReports({ kind, page }).catch(() => null);
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6">
      <Breadcrumb items={[{ href: "/market-insights", label: "Market insights" }]} />
      <h1 className="text-3xl font-semibold tracking-tight text-navy sm:text-4xl">Market reports</h1>
      <FilterForm label="Filter reports" submit="Show" className="flex flex-wrap items-end gap-3">
        <FilterSelect id="kind" label="Type of report" value={kind}>
          <option value="">All types</option>
          {REPORT_KINDS.map((k) => (
            <option key={k} value={k}>
              {REPORT_KIND_LABELS[k]}
            </option>
          ))}
        </FilterSelect>
      </FilterForm>
      {!data ? (
        <Notice failed title="Reports couldn't be loaded">
          Please try again in a moment.
        </Notice>
      ) : data.results.length === 0 ? (
        <Notice title="No reports published yet">Reports appear here once they have been reviewed.</Notice>
      ) : (
        <>
          <ReportList reports={data.results} />
          <Pager previous={data.previous ? href(PATH, { kind, page: page - 1 }) : null} next={data.next ? href(PATH, { kind, page: page + 1 }) : null} />
        </>
      )}
    </div>
  );
}
