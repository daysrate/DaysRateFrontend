import { FileWarning } from "lucide-react";

type ContentPageProps = {
  title: string;
  intro?: React.ReactNode;
  /**
   * Legal drafts are shown with a visible notice until counsel signs them
   * off, so nobody mistakes them for terms in force.
   */
  draft?: boolean;
  /** In-page contents: [anchor id, heading] pairs. */
  toc?: [string, string][];
  children: React.ReactNode;
};

export function ContentPage({ title, intro, draft = false, toc, children }: ContentPageProps) {
  return (
    <>
      <div className="border-b border-border bg-pale-blue/50">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
          <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-navy sm:text-4xl">{title}</h1>
          {intro && <div className="mt-4 max-w-2xl text-lg leading-relaxed text-cool-grey">{intro}</div>}
        </div>
      </div>
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_16rem] lg:py-14">
        <div>
          {draft && (
            <div role="note" className="mb-8 flex max-w-3xl gap-3 rounded-lg border border-gold-deep/30 bg-pale-gold p-4 text-sm text-ink">
              <FileWarning className="mt-0.5 size-5 shrink-0 text-gold-deep" aria-hidden="true" />
              <p>
                <strong className="font-semibold text-navy">Draft for legal review.</strong> This page describes how Days Rate
                works today. It has not yet been approved by counsel and is not yet in force.
              </p>
            </div>
          )}
          <article className="content-prose">{children}</article>
        </div>
        {toc && toc.length > 0 && (
          <nav aria-label="On this page" className="hidden lg:block">
            <div className="sticky top-24 space-y-2 text-sm">
              <p className="font-semibold text-navy">On this page</p>
              <ul className="space-y-1.5">
                {toc.map(([id, label]) => (
                  <li key={id}>
                    <a href={`#${id}`} className="text-cool-grey hover:text-brand-blue">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        )}
      </div>
    </>
  );
}
