# Decisions

Deliberate trade-offs, in ADR style: context, decision, consequences, and when to revisit.

## 1. Rate limiting is per instance and in memory

- **Context.** Every POST route is guarded by a token bucket and an in-flight cap to protect the
  Gemini quota and the upstream APIs.
- **Decision.** Limiters are in-process Maps behind the `RateLimiter` and `ConcurrencyLimiter`
  interfaces (`lib/rateLimit.ts`, `lib/concurrencyLimit.ts`), with LRU-capped keys.
- **Consequences.** No extra infrastructure, no network hop on the hot path. On a multi-instance or
  serverless host each instance has its own budget, so the effective limit is multiplied by the
  instance count and resets on cold start. The client key is the platform-set
  `x-vercel-forwarded-for` on Vercel, or `X-Forwarded-For` / `X-Real-IP` only when
  `TRUST_PROXY_HEADERS=true` (set it only behind a proxy that overwrites them). Requests with no
  trusted address share one strict fallback bucket per route type (fail closed), and the server
  logs a warning at startup when it cannot identify clients.
- **Global caps.** Model routes also pass a process-wide gate: at most `API.maxConcurrentGenerations`
  (8) generations at once and `DAILY_MODEL_BUDGET` (default 2,000; `0` switches model routes off)
  model calls per UTC day, retries included, answering 503 with `Retry-After` when exhausted
  (`lib/api/capacity.ts`). Each identified client also has a daily plan quota (429 when used up),
  so one caller cannot spend the whole budget. Air-data routes have their own process-wide cap.
- **Scaling path.** Implement `RateLimiter` against a shared store (Redis or Upstash) and inject it
  in `lib/api/deps.ts`; routes and tests do not change. Also set a spend cap on the Gemini key.

## 2. Nonce CSP forces dynamic rendering

- **Context.** A strict CSP (`script-src 'nonce-…' 'strict-dynamic'`) needs a fresh nonce per
  response.
- **Decision.** `proxy.ts` issues the nonce and the root layout awaits `connection()`, so every page
  renders per request.
- **Consequences.** No static or CDN caching of HTML; pages are small and the expensive work is in
  API routes, so the cost is low. In exchange there is no `'unsafe-inline'` for scripts or styles.
  Charts use SVG attributes rather than inline `style` for the same reason.
- **Revisit.** If static caching becomes important, move to hash-based CSP for the few inline
  scripts and measure.

## 3. Full-plan JSON, not streaming

- **Context.** A plan takes roughly 30 s to generate.
- **Decision.** The server asks Gemini for one schema-constrained JSON document, validates it with
  Zod (lenient at the model boundary, strict at rest), normalises it, then returns it whole.
- **Consequences.** The user waits behind a progress message with a cancel button, but no partial or
  invalid plan is ever rendered, and the commitments, tally and exposure maths always see a complete
  plan. Streaming partial JSON would need an incremental parser and per-section validation.
- **Revisit.** Stream per tab once the schema is split into independently valid sections.

## 4. Zod runs in the browser

- **Context.** The client reads `localStorage` and API responses, both outside the type system.
- **Decision.** The same Zod schemas validate stored workspaces and API responses at the trust
  boundary, and invalid or old-version data is discarded. The schemas are shared with the server,
  which keeps one source of truth.
- **Consequences.** A few tens of kB of client JavaScript. Zod's `new Function` fast path would
  violate the nonce CSP, so `lib/zod.ts` sets `jitless` in the browser only; it is covered by
  `tests/unit/zod.test.ts` and by a Playwright guard that fails on any CSP violation.

## 5. No CAPTCHA

- **Decision.** No CAPTCHA or third-party bot challenge.
- **Why.** It would add a tracker and a script origin to a privacy-first, no-account tool and hurt
  accessibility. Same-site checks, rate limits, in-flight caps, body caps and a provider spend cap
  bound abuse and cost instead.
- **Revisit.** If sustained abuse appears, add a privacy-preserving challenge (for example
  proof-of-work) in front of `/api/plan` and `/api/refine` only.

## 6. US AQI scale with WHO multiples

- **Decision.** Bands and numbers use the US EPA AQI (the scale Open-Meteo provides), and
  pollutant levels are also expressed as multiples of the WHO 2021 guidelines.
- **Why.** One widely recognised scale for the headline, plus a health-based reference that does
  not depend on a national standard. Other national indices (for example India's NAQI) differ in
  breakpoints; mapping them is out of scope.

## 7. English only

- **Decision.** The UI and the prompt are English; `lang="en"` is set on the page.
- **Consequences.** Households writing notes in another language may get English output. Localising
  needs translated copy, locale-aware number formats and a language instruction plus `lang`
  attributes on generated text.

## 8. Mutation testing runs nightly, not per pull request

- **Decision.** Coverage is enforced at 100% with V8, and Stryker (`@stryker-mutator/vitest-runner`,
  `stryker.config.json`, scoped to `lib/**`, break threshold 80) runs from a scheduled or manual
  workflow (`.github/workflows/mutation.yml`), not in the pull-request gate.
- **Why.** Coverage proves code ran, not that assertions would notice a change; mutation testing
  does. It re-runs the unit suite once per mutant, which is too much repeated work for every pull
  request. A single-file run on `lib/aqi.ts` verified that the runner works with Vitest 5.
- **Revisit.** Move it into the PR gate for changed files if the nightly score stays high.

## 9. Install lifecycle scripts are skipped in CI, not via `.npmrc`

- **Decision.** CI uses `npm ci --ignore-scripts`; the repository has no `ignore-scripts=true`
  `.npmrc`.
- **Why.** Local tooling such as Playwright browsers and platform binaries (`fsevents`,
  `unrs-resolver`) relies on explicit installs or optional dependencies, which work without scripts
  in CI, but a repository-wide setting would surprise contributors. Registry signatures are
  verified with `npm audit signatures`, and GitHub Actions are pinned to commit SHAs.

## 10. Firefox end-to-end runs in CI only

Chromium (desktop and mobile emulation) runs everywhere. Firefox is added automatically when `CI`
is set, or locally with `E2E_ALL_BROWSERS=1` after `npx playwright install firefox`, so a plain
`npm run test:e2e` does not require extra browser downloads. WebKit (the engine behind Safari) is not
included: its Linux build differs from Safari on the platforms that matter (iOS), geolocation and
`Sec-Fetch-Site` behaviour need separate care, and the app uses no engine-specific features beyond
those already exercised. Add a mobile WebKit project if Safari-only bugs appear.

## 11. Trusted Types are not enforced yet

- **Context.** `require-trusted-types-for 'script'` hardens DOM XSS sinks.
- **Decision.** Not added to the CSP. The app never writes HTML from strings (model text renders
  as React text nodes; no `dangerouslySetInnerHTML`), but Next's Turbopack chunk loader assigns
  raw script URLs and the framework documents no Trusted Types policy, so enforcing it risks
  breaking hydration in production. `tests/unit/proxy.test.ts` records the omission.
- **Evidence.** A report-only `require-trusted-types-for 'script'` policy was trialled: the Next.js
  runtime raised `trusted-types-sink` violations on every page load in the Playwright suite, which
  would also flood `/api/csp-report` in production, so the trial was removed.
- **Revisit** when Next ships a Trusted Types policy for its runtime.

## 12. Identical plan requests are not deduplicated

Two households (or one household twice) asking for a plan for the same place within the air-cache
window still get two model calls. Coalescing them would detach a generation from the requesting
client's abort signal (a cancelled request would keep spending quota for someone else) and share
one household's plan with another. Double submits are already blocked client-side and by the
per-client in-flight cap.

## 13. Lookups stay POST-only

`/api/places` and `/api/air` are idempotent, but they take a place name or coordinates. As POST
bodies those never appear in URLs, logs or browser history, and one pipeline enforces same-origin,
body limits and validation for every route. Server-side TTL caches (15 minutes per ~1 km cell for
air, per normalised query for geocoding) give the cache benefit without CDN-visible URLs.

## 14. No in-app colour-theme switch

Light and dark themes follow `prefers-color-scheme`, and `prefers-contrast: more` and forced colours
are supported. A manual toggle would need persisted state before first paint (an inline script,
which the nonce CSP would have to allow) for little gain over the operating-system setting. The
real reason is scope: the per-request nonce makes such a script possible, but it would add persisted
state and a second code path to test for a preference the operating system already expresses.

## 15. Test seams marked `@internal`

A few pure functions (`createLogger`, `addressKey`, `dominantPollutant`, `isStagnant`,
`outdoorWindows`, `createWorkspaceStore`) are used inside their modules and exported only so unit
tests can exercise them directly. They carry `@internal` so `knip --production` treats them as test
seams rather than public API.

## 16. Timezone is fixed to UTC in tests

Local-day logic takes an injected clock and zone, so tests run in UTC from one place
(`vitest.config.mts`; `playwright.config.ts` for e2e) instead of per-script environment variables.

## 17. Property-based tests cover parsers and pure rules

`tests/unit/properties.test.ts` uses fast-check for the invariants example tests cannot enumerate:
`sanitizeText` is idempotent and removes control and bidirectional characters, `readJsonBody` never
accepts more than its cap, `aqiCategory` never gets less severe as the reading rises,
`roundCoordinate` is idempotent and `truncateAtWord` never exceeds its limit. Example tests still
document the specific boundary cases.

## 18. No end-to-end success path through the real plan route

- **Context.** `/api/plan` and `/api/refine` need Gemini, and `/api/places` and `/api/air` need
  Open-Meteo. The service takes its Open-Meteo and Gemini clients by injection, but the production
  build offers no environment switch to point them at a local fake.
- **Decision.** Playwright intercepts `/api/*` in the browser for journeys, and the real server is
  exercised for what needs no upstream: security headers, every request-rejection path, the rate
  limit (429 with `Retry-After`), and the CSP report endpoint. The route-to-service wiring is
  covered by Vitest API tests with fakes.
- **Consequence.** A contract drift between the browser schemas and the real server response would
  be caught by the shared Zod schemas and the manual live run, not by e2e.
- **Revisit.** Add an `E2E`-only upstream base URL setting and a local fake server if a drift bug
  ever ships.
