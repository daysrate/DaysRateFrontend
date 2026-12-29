export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/** Public, indexable pages. /compare is a per-search snapshot and stays out. */
export const INDEXABLE_PATHS = ["/", "/rates", "/for-institutions", "/business", "/data", "/institutions", "/education", "/market-insights", "/market-insights/reports", "/market-insights/methodology", "/about", "/contact", "/privacy-policy", "/terms", "/disclaimer"] as const;
