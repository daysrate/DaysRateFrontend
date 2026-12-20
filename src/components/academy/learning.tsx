"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Bookmark, BookmarkCheck, CheckCircle2 } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { recordProgress, toggleSaved, useLearning } from "@/lib/learning";

export function SaveButton({ href, title }: { href: string; title: string }) {
  const saved = useLearning().saved.some((s) => s.href === href);
  return (
    <Button type="button" variant="outline" size="lg" aria-pressed={saved} onClick={() => toggleSaved({ href, title })}>
      {saved ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
      {saved ? "Saved" : "Save"}
    </Button>
  );
}

/** Records how far down the page the reader got, and lets them finish it. */
export function LessonProgress({ slug, title }: { slug: string; title: string }) {
  const done = (useLearning().progress[slug]?.percent ?? 0) >= 100;

  useEffect(() => {
    const measure = () => {
      const height = document.documentElement.scrollHeight - window.innerHeight;
      const reached = height > 0 ? Math.round((window.scrollY / height) * 100) : 0;
      // Finishing is the reader's call, so scrolling stops at 90%. Steps of
      // ten keep this from writing on every scroll event.
      recordProgress(slug, title, Math.min(90, Math.max(10, Math.floor(reached / 10) * 10)));
    };
    measure();
    window.addEventListener("scroll", measure, { passive: true });
    return () => window.removeEventListener("scroll", measure);
  }, [slug, title]);

  if (done) {
    return (
      <p role="status" className="flex items-center gap-2 font-medium text-navy">
        <CheckCircle2 className="size-5 text-brand-blue" aria-hidden="true" />
        Completed
      </p>
    );
  }
  return (
    <Button type="button" size="lg" onClick={() => recordProgress(slug, title, 100)}>
      Mark as complete
    </Button>
  );
}

export function LessonStatus({ slug }: { slug: string }) {
  const percent = useLearning().progress[slug]?.percent ?? 0;
  if (!percent) return null;
  return <span className="text-sm text-cool-grey">{percent >= 100 ? "Completed" : `${percent}% read`}</span>;
}

/** "2 of 5 lessons completed" and where to carry on. */
export function CourseProgress({ lessons }: { lessons: { slug: string; title: string }[] }) {
  const { progress } = useLearning();
  const done = lessons.filter((l) => (progress[l.slug]?.percent ?? 0) >= 100).length;
  const next = lessons.find((l) => (progress[l.slug]?.percent ?? 0) < 100);
  const started = lessons.some((l) => progress[l.slug]);
  return (
    <div className="flex flex-wrap items-center gap-4">
      {next ? (
        <Link href={`/education/${next.slug}`} className={buttonVariants({ size: "lg" })}>
          {started ? "Continue" : "Start course"}
        </Link>
      ) : (
        <p className="font-medium text-navy">You&apos;ve completed this course.</p>
      )}
      <p className="text-sm text-cool-grey">
        {done} of {lessons.length} lessons completed
      </p>
    </div>
  );
}

/** Nothing until the reader has saved or started something. */
export function MyLearning() {
  const { saved, progress } = useLearning();
  const items = Object.entries(progress).sort((a, b) => b[1].at - a[1].at);
  const current = items.filter(([, p]) => p.percent < 100).slice(0, 4);
  const completed = items.filter(([, p]) => p.percent >= 100);
  if (!saved.length && !items.length) return null;

  const list = (heading: string, rows: { href: string; title: string; note?: string }[]) =>
    rows.length > 0 && (
      <div>
        <h3 className="font-medium text-navy">{heading}</h3>
        <ul className="mt-2 space-y-1.5 text-sm">
          {rows.map((r) => (
            <li key={r.href}>
              <Link href={r.href} className="text-brand-blue hover:underline">
                {r.title}
              </Link>
              {r.note && <span className="text-cool-grey"> · {r.note}</span>}
            </li>
          ))}
        </ul>
      </div>
    );

  return (
    <section aria-labelledby="my-learning" className="rounded-xl border border-border bg-pale-blue/50 p-5">
      <h2 id="my-learning" className="text-lg font-semibold text-navy">
        Your learning
      </h2>
      <div className="mt-4 grid gap-6 sm:grid-cols-3">
        {list("Continue", current.map(([slug, p]) => ({ href: `/education/${slug}`, title: p.title, note: `${p.percent}%` })))}
        {list("Saved", saved.slice(0, 6))}
        {list(`Completed (${completed.length})`, completed.slice(0, 4).map(([slug, p]) => ({ href: `/education/${slug}`, title: p.title })))}
      </div>
      <p className="mt-4 text-sm text-cool-grey">Kept in this browser only.</p>
    </section>
  );
}
