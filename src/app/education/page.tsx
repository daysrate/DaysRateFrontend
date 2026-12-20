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
  const [articles, categories, courses] = await Promise.allSettled([
    getAcademyArticles({ ...filters, page }),
    getAcademyCategories(),
    browsing ? getAcademyCourses() : Promise.resolve(null),
  ]);
  const data = articles.status === "fulfilled" ? articles.value : null;
  const courseList = courses.status === "fulfilled" ? (courses.value?.results ?? []) : [];

  return (
    <>
      <PageHero title="Days Rate Academy">
        <p>Learn how exchange rates, fees and transfers work, so you can compare with confidence. Everything here is free.</p>
      </PageHero>
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
        <FilterForm label="Search the Academy" className="grid gap-3 rounded-xl border border-border bg-white p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto] lg:items-end">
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
          <FilterSelect id="type" label="Type" value={filters.type}>
            <option value="">All types</option>
            {CONTENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {CONTENT_TYPE_LABELS[t]}
              </option>
            ))}
          </FilterSelect>
        </FilterForm>

        {browsing && <MyLearning />}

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
                {browsing ? "Guides and lessons" : "Results"}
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
        ) : articles.status === "rejected" && page === 1 ? (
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
    </>
  );
}
