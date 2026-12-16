import type { MetadataRoute } from "next";

import { getDirectory } from "@/lib/api/endpoints";
import { INDEXABLE_PATHS, SITE_URL } from "@/lib/site";

export const revalidate = 3600;

/** Static pages plus every verified institution profile. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = INDEXABLE_PATHS.map((path) => ({ url: `${SITE_URL}${path === "/" ? "" : path}` }));
  try {
    for (let page = 1; page <= 50; page++) {
      const data = await getDirectory({ page });
      for (const i of data.results) entries.push({ url: `${SITE_URL}/institutions/${i.slug}` });
      if (!data.next) break;
    }
  } catch {
    // Backend unavailable: publish the static pages rather than fail.
  }
  return entries;
}
