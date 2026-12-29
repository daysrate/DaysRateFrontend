/** Which content areas exist. Kept out of the client component file so server pages can read it. */
export type Kind = "articles" | "reports";
export const KINDS: Record<Kind, { base: string; singular: string; plural: string }> = {
  articles: { base: "platform-admin/academy/articles", singular: "article", plural: "Academy articles" },
  reports: { base: "platform-admin/market/reports", singular: "report", plural: "Market reports" },
};
