import { MarketTicker } from "@/components/home/market-ticker";
import { loadTicker } from "@/lib/server-data";

// The home page's market strip, shown above the site header.
export const revalidate = 60;

export default async function HomeTicker() {
  return <MarketTicker items={await loadTicker()} />;
}
