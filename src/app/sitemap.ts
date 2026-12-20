import type { MetadataRoute } from "next";

import { getAcademyArticles, getAcademyCourses, getDirectory, getMarketReports } from "@/lib/api/endpoints";
import type { Paginated } from "@/lib/api/types";
import { INDEXABLE_PATHS, SITE_URL } from "@/lib/site";

export const revalidate = 3600;

async function slugs(load: (page: number) => Promise<Paginated<{ slug: string }>>, base: string): Promise<MetadataRoute.Sitemap> {
  const out: MetadataRoute.Sitemap = [];
  try {
    for (let page = 1; page <= 50; page++) {
      const data = await load(page);
      for (const item of data.results) out.push({ url: `${SITE_URL}${base}/${item.slug}` });
      if (!data.next) break;
    }
  } catch {
    // Backend unavailable: publish the rest rather than fail.
  }
  return out;
}

/** Static pages plus every verified institution, Academy item and report. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const dynamic = await Promise.all([
    slugs((page) => getDirectory({ page }), "/institutions"),
    slugs((page) => getAcademyArticles({ page }), "/education"),
    slugs((page) => getAcademyCourses({ page }), "/education/courses"),
    slugs((page) => getMarketReports({ page }), "/market-insights/reports"),
  ]);
  return [...INDEXABLE_PATHS.map((path) => ({ url: `${SITE_URL}${path === "/" ? "" : path}` })), ...dynamic.flat()];
}
