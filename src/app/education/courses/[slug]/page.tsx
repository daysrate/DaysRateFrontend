import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { CourseProgress, LessonStatus, SaveButton } from "@/components/academy/learning";
import { Breadcrumb } from "@/components/content/page-parts";
import { CONTENT_TYPE_LABELS, LEVEL_LABELS } from "@/lib/academy-labels";
import { ApiError } from "@/lib/api/client";
import { getAcademyCourse } from "@/lib/api/endpoints";

const load = cache(async (slug: string) => {
  try {
    return await getAcademyCourse(slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = await load((await params).slug);
  return { title: course.seo_title || course.title, description: course.seo_description || course.summary, alternates: { canonical: `/education/courses/${course.slug}` } };
}

export default async function CoursePage({ params }: Props) {
  const course = await load((await params).slug);
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6">
      <header className="max-w-3xl space-y-4">
        <Breadcrumb items={[{ href: "/education", label: "Academy" }]} />
        <h1 className="text-3xl font-semibold tracking-tight text-navy sm:text-4xl">{course.title}</h1>
        <p className="text-lg text-cool-grey">{course.summary}</p>
        <p className="text-sm text-cool-grey">
          {LEVEL_LABELS[course.level]} · {course.category.name}
        </p>
        <SaveButton href={`/education/courses/${course.slug}`} title={course.title} />
      </header>
      {course.lessons.length > 0 && <CourseProgress lessons={course.lessons.map(({ slug, title }) => ({ slug, title }))} />}
      <section aria-labelledby="lessons" className="max-w-3xl">
        <h2 id="lessons" className="text-xl font-semibold text-navy">
          Lessons
        </h2>
        <ol className="mt-4 divide-y divide-border rounded-xl border border-border bg-white">
          {course.lessons.map((lesson, i) => (
            <li key={lesson.slug} className="relative flex items-start gap-4 p-4 hover:bg-pale-blue/50">
              <span className="figures w-5 shrink-0 text-cool-grey">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <Link href={`/education/${lesson.slug}`} className="font-medium text-navy after:absolute after:inset-0">
                  {lesson.title}
                </Link>
                <p className="text-sm text-cool-grey">
                  {CONTENT_TYPE_LABELS[lesson.content_type]} · {lesson.reading_minutes} min
                </p>
              </div>
              <LessonStatus slug={lesson.slug} />
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
