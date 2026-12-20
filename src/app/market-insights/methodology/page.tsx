import type { Metadata } from "next";

import { Markdown } from "@/components/content/markdown";
import { Notice, PageHero } from "@/components/content/page-parts";
import { getMethodology } from "@/lib/api/endpoints";

export const metadata: Metadata = {
  title: "How we calculate market insights",
  description: "Where Days Rate's market figures come from, what is left out, and when we don't publish a number.",
};

export default async function MethodologyPage() {
  const data = await getMethodology().catch(() => null);
  return (
    <>
      <PageHero title="How we calculate market insights" />
      <div className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6">
        {data ? (
          <>
            <Markdown text={data.text} />
            <section className="content-prose">
              <h2>Types of rate</h2>
              <ul>
                {data.rate_types.map((t) => (
                  <li key={t.code}>
                    <strong>{t.label}.</strong> {t.meaning}
                  </li>
                ))}
              </ul>
              <h2>What we don&apos;t publish</h2>
              <ul>
                {data.not_published.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </section>
          </>
        ) : (
          <Notice failed title="The methodology couldn't be loaded">
            Please try again in a moment.
          </Notice>
        )}
      </div>
    </>
  );
}
