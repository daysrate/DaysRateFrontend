import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Download, ExternalLink, PlayCircle } from "lucide-react";

import { LessonProgress, SaveButton } from "@/components/academy/learning";
import { QuizPanel } from "@/components/academy/quiz-panel";
import { Markdown } from "@/components/content/markdown";
import { Breadcrumb } from "@/components/content/page-parts";
import { CONTENT_TYPE_LABELS } from "@/lib/academy-labels";
import { ApiError } from "@/lib/api/client";
import { getAcademyArticle } from "@/lib/api/endpoints";
import { formatDate } from "@/lib/format";

const load = cache(async (slug: string) => {
  try {
    return await getAcademyArticle(slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const article = await load((await params).slug);
  const title = article.seo_title || article.title;
  const description = article.seo_description || article.summary;
  return {
    title,
    description,
    alternates: { canonical: `/education/${article.slug}` },
    openGraph: { type: "article", title, description, publishedTime: article.published_at, images: article.cover_image ? [article.cover_image] : undefined },
  };
}

const size = (bytes: number) => (bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`);

export default async function ArticlePage({ params }: Props) {
  const article = await load((await params).slug);
  const reviewed = formatDate(article.updated_at);
  const published = formatDate(article.published_at);

  return (
    <article className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6">
      <header className="max-w-3xl space-y-4">
        <Breadcrumb
          items={[
            { href: "/education", label: "Academy" },
            { href: `/education?category=${article.category.slug}`, label: article.category.name },
          ]}
        />
        <h1 className="text-3xl font-semibold tracking-tight text-navy sm:text-4xl">{article.title}</h1>
        <p className="text-lg text-cool-grey">{article.summary}</p>
        <p className="text-sm text-cool-grey">
          {CONTENT_TYPE_LABELS[article.content_type]} · {article.reading_minutes} min read
          {article.byline && ` · By ${article.byline}`} · {published}
          {reviewed !== published && ` (updated ${reviewed})`}
        </p>
        <SaveButton href={`/education/${article.slug}`} title={article.title} />
      </header>

      {article.cover_image && (
        <Image src={article.cover_image} alt="" width={1200} height={600} priority className="max-w-3xl rounded-xl object-cover max-md:w-full" />
      )}

      {article.video && (
        <a
          href={article.video.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex max-w-3xl items-center gap-3 rounded-xl border border-border bg-pale-blue p-4 font-medium text-navy hover:border-brand-blue"
        >
          <PlayCircle className="size-6 text-brand-blue" aria-hidden="true" />
          Watch the video
          <ExternalLink className="ml-auto size-4 text-cool-grey" aria-label="Opens in a new tab" />
        </a>
      )}

      <Markdown text={article.body} />

      {article.attachments.length > 0 && (
        <section aria-labelledby="downloads" className="max-w-3xl">
          <h2 id="downloads" className="text-xl font-semibold text-navy">
            Downloads
          </h2>
          <ul className="mt-3 space-y-2">
            {article.attachments.map((a) => (
              <li key={a.id}>
                <a href={a.url} download target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-2 font-medium text-brand-blue hover:underline">
                  <Download className="size-4" aria-hidden="true" />
                  {a.title}
                  {a.size_bytes !== null && <span className="font-normal text-cool-grey">({size(a.size_bytes)})</span>}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {article.quiz && <QuizPanel quiz={article.quiz} />}

      <footer className="max-w-3xl space-y-5 border-t border-border pt-6">
        <LessonProgress slug={article.slug} title={article.title} />
        {article.tags.length > 0 && (
          <ul aria-label="Topics" className="flex flex-wrap gap-2 text-sm">
            {article.tags.map((t) => (
              <li key={t.slug}>
                <Link href={`/education?tag=${t.slug}`} className="inline-block rounded-lg bg-muted px-3 py-1.5 text-ink hover:bg-pale-blue">
                  {t.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="text-sm text-cool-grey">Educational information, not financial advice. Rates and fees change, so compare before you exchange.</p>
      </footer>
    </article>
  );
}
