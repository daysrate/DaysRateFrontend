export type NavLink = { href: string; label: string; ready: boolean };

// Five destinations keep the header on one line at laptop widths; company
// pages (about, businesses, data licensing) live in the footer.
export const MAIN_NAV: NavLink[] = [
  { href: "/compare", label: "Compare", ready: true },
  { href: "/rates", label: "Live rates", ready: true },
  { href: "/institutions", label: "Providers", ready: true },
  { href: "/market-insights", label: "Market insights", ready: true },
  { href: "/education", label: "Learn", ready: true },
];

export const FOOTER_GROUPS: { heading: string; links: { href: string; label: string }[] }[] = [
  {
    heading: "Compare",
    links: [
      { href: "/compare", label: "Compare rates" },
      { href: "/rates", label: "Live rates" },
      { href: "/institutions", label: "Verified providers" },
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
      { href: "/for-institutions", label: "For institutions" },
      { href: "/business", label: "For businesses" },
      { href: "/data", label: "Data licensing" },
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
