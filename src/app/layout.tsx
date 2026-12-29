import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import { Providers } from "@/components/providers";
import { SiteFooter } from "@/components/layout/site-footer";
import { PublicOnly } from "@/components/layout/public-only";
import { SiteHeader } from "@/components/layout/site-header";
import { FloatingTutorial } from "@/components/tutorial/floating-tutorial";
import "./globals.css";

const sans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Days Rate — Compare exchange rates before you trade", template: "%s | Days Rate" },
  description:
    "Compare exchange rates, fees and expected payouts from verified financial institutions before choosing where to exchange.",
  openGraph: { siteName: "Days Rate", type: "website" },
};

// `ticker` is the @ticker slot: the market strip above the header on the
// home page, nothing anywhere else.
export default function RootLayout({ children, ticker }: Readonly<{ children: React.ReactNode; ticker: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="flex min-h-dvh flex-col bg-white antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:shadow"
        >
          Skip to content
        </a>
        <Providers>
          {ticker}
          <SiteHeader />
          <main id="main" className="flex-1">
            {children}
          </main>
          <PublicOnly>
            <SiteFooter />
            <FloatingTutorial />
          </PublicOnly>
        </Providers>
      </body>
    </html>
  );
}
