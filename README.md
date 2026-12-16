# Days Rate — public website

Next.js 15 frontend for Days Rate, a foreign-exchange comparison platform.
Days Rate never receives, holds, transfers, escrows or settles customer funds:
this site only compares quotations and hands visitors off to the provider they
choose.

The architecture plan and the reasoning behind it are in
[`docs/phase4/01-architecture-plan.md`](docs/phase4/01-architecture-plan.md).

## Running locally

Requires Node 20+ and the DaysRate Django backend running.

```bash
cp .env.example .env.local   # then point API_BASE_URL at your backend
npm install
npm run dev                  # http://localhost:3000
```

The browser never calls Django directly: `/backend/*` is proxied to
`${API_BASE_URL}/api/v1/*/` by a Next.js rewrite, so the CSP can stay at
`connect-src 'self'`. Server components call `API_BASE_URL` directly.

## Checks

```bash
npm test            # Vitest + Testing Library + MSW
npm run typecheck
npm run lint
npm run build
```

Test fixtures live only in `src/test/` and are never imported by application
code; there is no mock data path in the app itself.

## Rules this codebase keeps

- The backend is the only source of rates, payouts and ranking. The frontend
  formats decimal strings without converting them to floats and never re-sorts.
- Every quotation shows its age and expiry. Cards that expire after load are
  marked expired and their handoff is disabled.
- Provider handoff sends only a comparison-result id. The backend builds the
  destination from the verified provider record (https only) and records the
  click; the browser re-checks https before navigating.
- No tokens in `localStorage`; no wallet, deposit or settlement features.
