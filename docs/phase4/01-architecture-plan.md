# Phase 4 — Frontend architecture plan

Status: first vertical slice (calculator → comparison → tracked provider handoff).
Everything else in the Phase 4 prompt builds on this and is sequenced in §7.

## 1. What existed before this repo

- `/Users/mac/Projects/React/DaysRateFrontend` is a purchased static HTML theme
  (jQuery, Bootstrap) with no Next.js code. Nothing is reused from it except as
  visual reference. Its logo is red/script and does not match the official
  palette, so the header uses a placeholder wordmark (`src/components/brand/logo.tsx`)
  until the official asset is supplied.
- The backend is `DaysRateBackend` (Django 5.1 / DRF), Phases 1–3 committed.

## 2. Stack

| Concern | Choice |
|---|---|
| Framework | Next.js 15.5 (App Router), React 19, TypeScript strict |
| Styling | Tailwind CSS 4, shadcn/ui (Base UI primitives), brand tokens in `globals.css` |
| Server state | TanStack Query (client components); `fetch` in server components |
| Forms | React Hook Form + Zod |
| Charts | Recharts (market insights, later slice) |
| Icons | lucide-react |
| Tests | Vitest + Testing Library + MSW (mock handlers live in `src/test/` only) |

## 3. Backend integration

### 3.1 One origin
The browser never calls the Django host directly. `next.config.ts` rewrites
`/backend/:path*` → `${API_BASE_URL}/api/v1/:path*`. Benefits: no CORS in
production, a strict `connect-src 'self'` CSP, and auth cookies (later slice)
stay first-party. Server components call `API_BASE_URL` directly.

`API_BASE_URL` is a server-only env var; no secret is ever exposed with
`NEXT_PUBLIC_`.

### 3.2 Endpoints confirmed to exist (read from the code, not the spec)

| Purpose | Endpoint | Notes |
|---|---|---|
| Currencies | `GET /currencies/` | code, name, symbol, minor_units |
| Pairs | `GET /currency-pairs/` | only one direction is stored; the engine inverts |
| Ticker | `GET /rates/current/?pair=USD/NGN` | latest CURRENT row per source |
| Comparison | `POST /comparisons/search/` | persisted; returns ranked results |
| Comparison replay | `GET /comparisons/{uuid}/` | shareable `/compare?id=` links |

### 3.3 Backend gaps found, fixed as part of this slice

1. **No countries endpoint** — the calculator needs sending/receiving country
   lists. Added `GET /countries/` (active countries only).
2. **Search results had no ids or provider detail** — a click could not be
   attributed to a quotation, and the cards had no fees/limits/validity.
   `ComparisonResultSerializer` now returns `id`, institution `{name, slug,
   logo, verified}`, fixed/variable fee, min/max amount, estimated delivery,
   `valid_until` (rate timestamp + the source's staleness threshold) and
   `handoff_available`.
3. **Empty results were indistinguishable** — "unsupported pair", "every
   rate stale" and "no providers" all came back as `results: []`. The search
   response now carries `pair_supported` and an `excluded_summary` with counts
   by reason (stale / no current quote / outside limits / delivery method /
   not eligible).
4. **No handoff** — added `ProviderHandoff` and `POST /handoffs/`
   (body: `{comparison_result: <id>}`). See §5.
5. **Sort options** — backend only sorted by payout or rate. Added
   `total_fees` and `delivery_time` so the frontend never re-ranks.
6. **Impressions were never recorded** (a Phase 3 limitation): search now
   writes one `QUOTATION_IMPRESSION` per institution-backed result.

### 3.4 Known backend limitations the UI is honest about

- `country` is accepted and stored but does not filter providers. The form
  collects sending and receiving country (spec §4C); the receiving country is
  sent as `country`. The summary shows both.
- Delivery methods are `BANK_DEPOSIT`, `CASH_PICKUP`, `MOBILE_WALLET`, `BRANCH`
  (the spec's "physical counter exchange" maps to `BRANCH`).
- Spread is only reported when the fee strategy reports it; otherwise the
  breakdown says "not reported by provider".

## 4. Freshness and caching rules

- Comparison responses are never cached by the frontend beyond the page
  view (`staleTime: 0`, `no-store` on the request).
- Every result shows its age and `valid_until`. A card whose `valid_until`
  passes while the page is open is re-labelled **Expired**, dimmed, and its
  handoff button disabled with a "Refresh results" action. This is display
  only — no rate is recomputed in the browser.
- The backend already excludes stale quotes from ranking; the client rule only
  covers time that passes after the response arrives.

## 5. Provider handoff

```
Go to provider ─► POST /backend/handoffs/ {comparison_result}
                  backend: result → quotation → source → institution
                           institution VERIFIED? website_url https?
                           quotation still CURRENT and not stale?
                           create ProviderHandoff(click_id) + OUTBOUND_CLICK event
                           destination = website_url + utm_* + dr_click=<click_id>
               ◄─ {click_id, destination_url}
client: assert destination is https:// (defence in depth) → window.location.assign
```

- The browser never submits a URL; it submits an id. No open redirect.
- Reference-feed results (no institution) have `handoff_available=false` and
  show "Reference rate — no provider to hand off to".
- A click is only a click. Funded conversion is never inferred.

## 6. Analytics

`src/lib/analytics.ts` is a thin `track(event, props)` with a typed event map
and a no-op transport until a vendor is chosen. Props are restricted to
non-identifying values (currency codes, amount *bucket*, rank, click id).

## 7. Sequencing after this slice

1. Shell pages: header/footer nav, disclaimer, legal pages.
2. Institution directory + profile (`GET /institutions/` already filters to
   VERIFIED for the public).
3. BDC location directory (`GET /branches/search/`).
4. Market insights + corridor pages (`/rates/history/`), with honest empty
   states and `noindex` for corridors without data.
5. Auth via Next route handlers storing JWTs in httpOnly cookies (backend
   returns tokens in the body; refresh rotation is on).
6. `/business/apply` wired to `POST /institutions/` (Phase 3 registration).
7. Academy, watchlist, alerts — **backend does not have these yet**; UI will
   be built against a documented contract and flagged as pending.
