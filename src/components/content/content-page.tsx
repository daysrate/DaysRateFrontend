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
      <div className="bg-navy text-white">
        <div className="container-page py-8 sm:py-10">
          <h1 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
          {intro && <div className="mt-3 max-w-2xl text-base leading-relaxed text-white/75">{intro}</div>}
        </div>
      </div>
      <div className="container-page grid gap-8 py-8 lg:grid-cols-[1fr_16rem] lg:py-10">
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
