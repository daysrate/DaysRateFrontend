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
  const days = Math.round(minutes / 1440);
  return `${days} ${days === 1 ? "day" : "days"}`;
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

/**
 * a − b on decimal strings, exactly (no float), as a decimal string with
 * the larger of the two scales. null when either isn't a plain decimal.
 */
export function subtractDecimal(a: string, b: string): string | null {
  const re = /^(-?)(\d+)(?:\.(\d+))?$/;
  const ma = re.exec(a.trim());
  const mb = re.exec(b.trim());
  if (!ma || !mb) return null;
  const scale = Math.max((ma[3] ?? "").length, (mb[3] ?? "").length);
  const toInt = (m: RegExpExecArray) => BigInt(`${m[1]}${m[2]}${(m[3] ?? "").padEnd(scale, "0")}`);
  const diff = toInt(ma) - toInt(mb);
  const negative = diff < BigInt(0);
  const digits = (negative ? -diff : diff).toString().padStart(scale + 1, "0");
  const int = digits.slice(0, digits.length - scale);
  const frac = scale ? `.${digits.slice(digits.length - scale)}` : "";
  return `${negative ? "-" : ""}${int}${frac}`;
}

const PREVIEW_SCALE = 12;

function toScaled(value: string): bigint | null {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!m) return null;
  const frac = (m[2] ?? "").slice(0, PREVIEW_SCALE).padEnd(PREVIEW_SCALE, "0");
  return BigInt(m[1] + frac);
}

/**
 * The backend's standard fee formula, exactly (no float), for a preview:
 * (amount − fixed fee − amount × bps / 10 000) × rate, rounded down to 2
 * decimals. null when an input isn't a plain positive decimal or the fees
 * use up the amount. A provider with its own fee rule set may differ: the
 * comparison engine is always the source of the figure customers see.
 */
export function previewPayout(amount: string, fixedFee: string, feeBps: string, rate: string): string | null {
  const a = toScaled(amount);
  const f = toScaled(fixedFee || "0");
  const r = toScaled(rate);
  if (a === null || f === null || r === null || !/^\d+$/.test(feeBps) || r <= BigInt(0)) return null;
  const after = a - f - (a * BigInt(feeBps)) / BigInt(10000);
  if (after <= BigInt(0)) return null;
  const cents = (after * r) / BigInt(10) ** BigInt(PREVIEW_SCALE * 2 - 2);
  const s = cents.toString().padStart(3, "0");
  return `${s.slice(0, -2)}.${s.slice(-2)}`;
}

/** A non-negative decimal string × 1,000, exactly (no float). */
export function timesThousand(v: string): string {
  const [int, frac = ""] = v.trim().split(".");
  const padded = frac.padEnd(3, "0");
  const whole = `${int}${padded.slice(0, 3)}`.replace(/^0+(?=\d)/, "");
  const rest = padded.slice(3);
  return rest ? `${whole}.${rest}` : whole;
}

/**
 * value × (1 + bps/10 000), exactly, rounded UP to 2 decimals so a target
 * built from it is never below the percentage asked for. null when value
 * isn't a plain non-negative decimal.
 */
export function raiseByBps(value: string, bps: number): string | null {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!m || !Number.isInteger(bps) || bps < 0) return null;
  const frac = m[2] ?? "";
  const scaled = BigInt(m[1] + frac); // value × 10^frac.length
  const num = scaled * BigInt(10000 + bps) * BigInt(100);
  const den = BigInt(10000) * BigInt(10) ** BigInt(frac.length);
  const cents = (num + den - BigInt(1)) / den;
  const s = cents.toString().padStart(3, "0");
  return `${s.slice(0, -2)}.${s.slice(-2)}`;
}
