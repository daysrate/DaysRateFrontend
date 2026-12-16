import { MapPin, Phone } from "lucide-react";

import type { DirectoryBranch } from "@/lib/api/types";

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : "");

function addressLines(b: DirectoryBranch): string[] {
  return [
    b.address_line1,
    b.address_line2,
    [b.city, b.state_region, b.postal_code].filter(Boolean).join(", "),
  ].filter(Boolean);
}

export function BranchList({ branches }: { branches: DirectoryBranch[] }) {
  if (branches.length === 0) {
    return <p className="rounded-xl border border-dashed border-border bg-white p-6 text-sm text-cool-grey">No verified branches listed.</p>;
  }
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {branches.map((b) => (
        <li key={b.id} className="rounded-xl border border-border bg-white p-5">
          <h3 className="font-semibold text-navy">{b.name}</h3>
          <div className="mt-3 space-y-2 text-sm text-ink">
            {addressLines(b).length > 0 && (
              <p className="flex gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-cool-grey" aria-hidden="true" />
                <span>
                  {addressLines(b).map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
                </span>
              </p>
            )}
            {b.phone && (
              <p className="flex items-center gap-2">
                <Phone className="size-4 shrink-0 text-cool-grey" aria-hidden="true" />
                <a href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} className="text-brand-blue hover:underline">
                  {b.phone}
                </a>
              </p>
            )}
          </div>

          {b.available_services.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Services">
              {b.available_services.map((s) => (
                <li key={s.value} className="rounded bg-pale-blue px-2 py-0.5 text-xs text-navy">
                  {s.label}
                </li>
              ))}
            </ul>
          )}

          {b.operating_hours.length > 0 && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-medium text-brand-blue">Opening hours</summary>
              <table className="mt-2 w-full text-left">
                <caption className="sr-only">Opening hours for {b.name}</caption>
                <tbody>
                  {[...b.operating_hours]
                    .sort((x, y) => x.weekday - y.weekday)
                    .map((h) => (
                      <tr key={h.weekday}>
                        <th scope="row" className="py-0.5 pr-4 font-normal text-cool-grey">
                          {h.weekday_label}
                        </th>
                        <td className="figures py-0.5">
                          {h.is_closed || !h.opens_at ? "Closed" : `${hhmm(h.opens_at)}–${hhmm(h.closes_at)}`}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
              <p className="mt-1 text-xs text-cool-grey">Local time ({b.operating_hours[0].timezone})</p>
            </details>
          )}
        </li>
      ))}
    </ul>
  );
}
