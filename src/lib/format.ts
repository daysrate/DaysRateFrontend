/**
 * Display formatting only. Backend decimals arrive as strings and are
 * grouped/rounded here as strings so a payout is never pushed through a
 * float on its way to the screen.
 */
export function formatDecimal(value: string | null | undefined, fractionDigits?: number): string {
  if (value === null || value === undefined || value === "") return "—";
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) return value;
  const [, sign, intPart, fracPart = ""] = match;
  let frac = fracPart;
  if (fractionDigits !== undefined) {
    // Truncate, never round up: an amount shown must not exceed what the
    // backend calculated.
    frac = fracPart.slice(0, fractionDigits).padEnd(fractionDigits, "0");
  }
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}${grouped}${frac ? `.${frac}` : ""}`;
}

export function formatMoney(value: string | null | undefined, currency: string, minorUnits = 2): string {
  const amount = formatDecimal(value, minorUnits);
  return amount === "—" ? amount : `${amount} ${currency}`;
}

/** Exchange rates keep more precision than money, but drop trailing zeros. */
export function formatRate(value: string | null | undefined): string {
  if (!value) return "—";
  const [intPart, frac = ""] = value.split(".");
  const kept = frac.slice(0, 6).replace(/0+$/, "").padEnd(2, "0");
  return formatDecimal(`${intPart}.${kept}`);
}

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export function formatAge(iso: string, now: number = Date.now()): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  const abs = Math.abs(seconds);
  if (abs < 60) return relative.format(seconds, "second");
  if (abs < 3600) return relative.format(Math.round(seconds / 60), "minute");
  if (abs < 86400) return relative.format(Math.round(seconds / 3600), "hour");
  return relative.format(Math.round(seconds / 86400), "day");
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
}

export function formatDuration(minutes: number | null): string {
  if (minutes === null) return "Not stated";
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 1440) return `${Math.round(minutes / 60)} h`;
  return `${Math.round(minutes / 1440)} days`;
}

/** A calendar date. "2026-12-16" stays the 16th in every timezone. */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(iso));
}

/** "+1.20%", "−0.40%" or "0.00%"; a dash when it couldn't be worked out. */
export function formatPercent(value: string | null | undefined, { signed = false } = {}): string {
  if (value === null || value === undefined || value === "") return "—";
  const negative = value.startsWith("-") && Number(value) !== 0;
  const digits = value.replace("-", "");
  return `${negative ? "−" : signed && Number(value) > 0 ? "+" : ""}${digits}%`;
}

export function formatDateTimeUtc(iso: string): string {
  const text = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(iso));
  return `${text} UTC`;
}

/**
 * A calculated average, rounded for reading: 2 decimals from 100 up, 4
 * below. Only for averages; a provider's own rate uses formatRate.
 */
export function formatAverage(value: string | null | undefined): string {
  if (!value) return "—";
  const n = Number(value);
  const digits = Math.abs(n) >= 100 ? 2 : 4;
  return n.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
