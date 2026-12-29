import type { MarketPoint } from "@/lib/api/types";

/**
 * A small trend line of daily averages. Days without enough providers
 * break the line instead of being joined across, so a gap is never drawn
 * as if a rate existed. Colour follows the period's direction; a flat or
 * unknown change stays neutral.
 */
export function Sparkline({ series, width = 96, height = 28, label }: { series: MarketPoint[]; width?: number; height?: number; label: string }) {
  const values = series.map((p) => (p.status === "ok" && p.average !== null ? Number(p.average) : null));
  const known = values.filter((v): v is number => v !== null);
  if (known.length < 2) return <span className="text-xs text-cool-grey">Not enough data</span>;
  const min = Math.min(...known);
  const max = Math.max(...known);
  const span = max - min || 1;
  const step = values.length > 1 ? width / (values.length - 1) : width;
  const segments: string[][] = [[]];
  values.forEach((v, i) => {
    if (v === null) {
      if (segments[segments.length - 1].length) segments.push([]);
      return;
    }
    const y = height - 2 - ((v - min) / span) * (height - 4);
    segments[segments.length - 1].push(`${(i * step).toFixed(1)},${y.toFixed(1)}`);
  });
  const first = known[0];
  const last = known[known.length - 1];
  const colour = last > first ? "var(--dr-gain)" : last < first ? "var(--dr-loss)" : "var(--dr-grey)";
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="overflow-visible">
      {segments
        .filter((s) => s.length > 1)
        .map((s, i) => (
          <polyline key={i} fill="none" stroke={colour} strokeWidth={1.75} strokeLinejoin="round" points={s.join(" ")} />
        ))}
    </svg>
  );
}
