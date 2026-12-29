import type { Metadata } from "next";
import { SearchX } from "lucide-react";
import Link from "next/link";

import { ArticleCard, CourseCard } from "@/components/academy/cards";
import { MyLearning } from "@/components/academy/learning";
import { Notice, PageHero, Pager } from "@/components/content/page-parts";
import { FilterForm, FilterSelect } from "@/components/filters/filter-form";
import { Input } from "@/components/ui/input";
import { CONTENT_TYPE_LABELS } from "@/lib/academy-labels";
import { getAcademyArticles, getAcademyCategories, getAcademyCourses } from "@/lib/api/endpoints";
import { CONTENT_TYPES } from "@/lib/api/types";
import { choice, href, one, pageParam, slugParam, type RawParams } from "@/lib/query-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Academy",
  description: "Free guides, lessons and quizzes on exchange rates, fees and sending money abroad.",
};

export default async function EducationPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const raw = await searchParams;
  const filters = {
    search: one(raw.search).trim().slice(0, 100),
    category: slugParam(raw.category),
    type: choice(raw.type, CONTENT_TYPES),
    tag: slugParam(raw.tag),
  };
  const page = pageParam(raw.page);
  const browsing = !Object.values(filters).some(Boolean) && page === 1;
  const [articles, categories, courses, faqs] = await Promise.allSettled([
    getAcademyArticles({ ...filters, page }),
    getAcademyCategories(),
    browsing ? getAcademyCourses() : Promise.resolve(null),
    browsing ? getAcademyArticles({ type: "FAQ" }) : Promise.resolve(null),
  ]);
  const faqList = faqs.status === "fulfilled" ? (faqs.value?.results.slice(0, 5) ?? []) : [];
  const data = articles.status === "fulfilled" ? articles.value : null;
  const courseList = courses.status === "fulfilled" ? (courses.value?.results ?? []) : [];
  const categoryList = categories.status === "fulfilled" ? categories.value : [];
  const featured = browsing ? (data?.results.find((a) => a.is_featured) ?? null) : null;

  return (
    <>
      <PageHero eyebrow="Learn" title="Learn to send money well">
        <p>Short, plain guides on rates, fees and staying safe, written by the Days Rate team. No jargon, no product pushing.</p>
      </PageHero>
      <div className="bg-surface">
      <div className="container-page space-y-8 py-8">
        <FilterForm label="Search the Academy" className="grid gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-[2fr_1fr_auto] sm:items-end">
          <input type="hidden" name="type" value={filters.type} />
          <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
            <label htmlFor="search" className="text-sm font-medium text-ink">
              Search by title, topic or keyword
            </label>
            <Input key={filters.search} id="search" name="search" type="search" defaultValue={filters.search} maxLength={100} className="h-12 bg-white text-base" />
          </div>
          <FilterSelect id="category" label="Category" value={filters.category}>
            <option value="">All categories</option>
            {(categories.status === "fulfilled" ? categories.value : []).map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </FilterSelect>
        </FilterForm>

        {browsing && featured && (
          <Link
            href={`/education/${featured.slug}`}
            className="group grid overflow-hidden rounded-2xl bg-navy text-white sm:grid-cols-[1.4fr_1fr]"
          >
            <div className="p-6 sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-wider text-gold">
                Featured {CONTENT_TYPE_LABELS[featured.content_type].toLowerCase()} · {featured.reading_minutes} min
              </p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">{featured.title}</h2>
              <p className="mt-2 max-w-xl text-white/75">{featured.summary}</p>
              <p className="mt-5 text-sm font-semibold text-gold group-hover:underline">Read the guide →</p>
            </div>
            {featured.cover_image ? (
              // eslint-disable-next-line @next/next/no-img-element -- served from the API origin
              <img src={featured.cover_image} alt="" className="hidden h-full w-full object-cover sm:block" />
            ) : (
              <div aria-hidden="true" className="hidden bg-[radial-gradient(circle_at_30%_30%,rgba(245,181,27,0.25),transparent_60%)] sm:block" />
            )}
          </Link>
        )}

        {browsing && <MyLearning />}

        {browsing && categoryList.length > 0 && (
          <section aria-labelledby="topics" className="space-y-4">
            <h2 id="topics" className="text-xl font-semibold text-navy">
              Browse by topic
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {categoryList.map((c) => (
                <li key={c.slug}>
                  <Link href={href("/education", { category: c.slug })} className="flex h-full flex-col rounded-xl border border-line bg-white p-4 hover:border-brand-blue/50">
                    <span className="font-semibold text-navy">{c.name}</span>
                    {c.description && <span className="mt-1 line-clamp-2 text-sm text-cool-grey">{c.description}</span>}
                    <span className="mt-auto pt-3 text-xs font-medium text-brand-blue">
                      {c.article_count} {c.article_count === 1 ? "guide" : "guides"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <nav aria-label="Type of content" className="no-scrollbar flex gap-2 overflow-x-auto">
          {[["", "All"] as const, ...CONTENT_TYPES.map((t) => [t, CONTENT_TYPE_LABELS[t]] as const)].map(([value, label]) => (
            <Link
              key={value || "all"}
              href={href("/education", { ...filters, type: value })}
              scroll={false}
              aria-current={filters.type === value ? "page" : undefined}
              className={cn(
                "whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium",
                filters.type === value ? "border-navy bg-navy text-white" : "border-line bg-white text-ink hover:border-brand-blue",
              )}
            >
              {label}
            </Link>
          ))}
        </nav>

        {courseList.length > 0 && (
          <section aria-labelledby="courses" className="space-y-4">
            <h2 id="courses" className="text-xl font-semibold text-navy">
              Courses
            </h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {courseList.map((c) => (
                <li key={c.slug}>
                  <CourseCard course={c} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {data && data.results.length > 0 ? (
          <section aria-labelledby="lessons" className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="lessons" className="text-xl font-semibold text-navy">
                {browsing ? "Latest" : "Results"}
              </h2>
              <p role="status" className="text-sm text-cool-grey">
                {data.count} {data.count === 1 ? "item" : "items"}
                {filters.tag && ` tagged “${filters.tag}”`}
                {!browsing && (
                  <>
                    {" · "}
                    <Link href="/education" className="text-brand-blue hover:underline">
                      Clear
                    </Link>
                  </>
                )}
              </p>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.results.map((a) => (
                <li key={a.slug}>
                  <ArticleCard article={a} />
                </li>
              ))}
            </ul>
            <Pager
              previous={data.previous ? href("/education", { ...filters, page: page - 1 }) : null}
              next={data.next ? href("/education", { ...filters, page: page + 1 }) : null}
            />
          </section>
        ) : null}

        {faqList.length > 0 && (
          <section aria-labelledby="faq" className="space-y-3">
            <h2 id="faq" className="text-xl font-semibold text-navy">
              Quick answers
            </h2>
            <div className="divide-y divide-line rounded-xl border border-line bg-white">
              {faqList.map((f) => (
                <details key={f.slug} className="group px-5 py-4">
                  <summary className="cursor-pointer list-none font-medium text-navy marker:hidden">
                    <span className="flex items-center justify-between gap-4">
                      {f.title}
                      <span aria-hidden="true" className="text-cool-grey transition-transform group-open:rotate-45">
                        +
                      </span>
                    </span>
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-ink">{f.summary}</p>
                  <Link href={`/education/${f.slug}`} className="mt-2 inline-block text-sm font-medium text-brand-blue hover:underline">
                    Read more
                  </Link>
                </details>
              ))}
            </div>
          </section>
        )}

        {data && data.results.length > 0 ? null : articles.status === "rejected" && page === 1 ? (
          <Notice failed title="The Academy is temporarily unavailable">
            Please try again in a moment.
          </Notice>
        ) : (
          <Notice icon={SearchX} title={browsing ? "Nothing published yet" : "Nothing matches your search"}>
            {!browsing && (
              <Link href="/education" className="text-brand-blue hover:underline">
                See everything
              </Link>
            )}
          </Notice>
        )}
      </div>
      </div>
    </>
  );
}
