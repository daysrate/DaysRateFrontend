export type NavLink = { href: string; label: string; ready: boolean };

// `ready: false` routes are planned for later Phase 4 slices
// (docs/phase4/01-architecture-plan.md §7); they render as "coming soon"
// instead of linking to a page that doesn't exist yet.
export const MAIN_NAV: NavLink[] = [
  { href: "/compare", label: "Compare Rates", ready: true },
  { href: "/rates", label: "Market Rates", ready: false },
  { href: "/institutions", label: "Institutions", ready: true },
  { href: "/market-insights", label: "Market Insights", ready: true },
  { href: "/education", label: "Academy", ready: true },
  { href: "/business", label: "For Businesses", ready: false },
  { href: "/about", label: "About Us", ready: true },
];

export const FOOTER_GROUPS: { heading: string; links: { href: string; label: string }[] }[] = [
  {
    heading: "Compare",
    links: [
      { href: "/compare", label: "Compare rates" },
      { href: "/institutions", label: "Verified institutions" },
    ],
  },
  {
    heading: "Learn",
    links: [
      { href: "/education", label: "Academy" },
      { href: "/market-insights", label: "Market insights" },
      { href: "/market-insights/methodology", label: "Methodology" },
    ],
  },
  {
    heading: "Company",
    links: [
      { href: "/about", label: "About us" },
      { href: "/contact", label: "Contact" },
    ],
  },
  {
    heading: "Legal",
    links: [
      { href: "/privacy-policy", label: "Privacy Policy" },
      { href: "/terms", label: "Terms of Use" },
      { href: "/disclaimer", label: "Disclaimer" },
    ],
  },
];
