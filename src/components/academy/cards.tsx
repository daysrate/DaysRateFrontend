import Image from "next/image";
import Link from "next/link";

import type { AcademyArticle, AcademyCourse } from "@/lib/api/types";
import { CONTENT_TYPE_LABELS, LEVEL_LABELS } from "@/lib/academy-labels";

export function ArticleCard({ article }: { article: AcademyArticle }) {
  return (
    <Card
      href={`/education/${article.slug}`}
      title={article.title}
      summary={article.summary}
      image={article.cover_image}
      eyebrow={`${CONTENT_TYPE_LABELS[article.content_type]} · ${article.category.name}`}
      footer={article.content_type === "FAQ" ? null : `${article.reading_minutes} min read${article.has_video ? " · video" : ""}`}
    />
  );
}

export function CourseCard({ course }: { course: AcademyCourse }) {
  return (
    <Card
      href={`/education/courses/${course.slug}`}
      title={course.title}
      summary={course.summary}
      image={course.cover_image}
      eyebrow={`Course · ${LEVEL_LABELS[course.level]}`}
      footer={`${course.lesson_count} ${course.lesson_count === 1 ? "lesson" : "lessons"}`}
    />
  );
}

function Card({ href, title, summary, image, eyebrow, footer }: { href: string; title: string; summary: string; image: string | null; eyebrow: string; footer: string | null }) {
  return (
    <article className="relative flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white transition-shadow hover:border-brand-blue/40 hover:shadow-md focus-within:ring-3 focus-within:ring-ring/40">
      {image && <Image src={image} alt="" width={640} height={320} className="aspect-[2/1] w-full object-cover" />}
      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-blue">{eyebrow}</p>
        <h3 className="mt-1 font-semibold text-navy">
          <Link href={href} className="outline-none after:absolute after:inset-0">
            {title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-3 text-sm text-ink">{summary}</p>
        {footer && <p className="mt-auto pt-4 text-sm text-cool-grey">{footer}</p>}
      </div>
    </article>
  );
}
