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
  trusted address skip the per-client buckets rather than sharing one "anonymous" bucket that a
  single caller could drain for everyone; the global caps below still bound them.
- **Global caps.** Model routes also pass a process-wide gate: at most `API.maxConcurrentGenerations`
  (8) generations at once and `DAILY_MODEL_BUDGET` (default 2,000; `0` switches model routes off)
  model requests per UTC day, answering 503 with `Retry-After` when exhausted (`lib/api/capacity.ts`).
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

## 4a. Timezone is fixed to UTC in tests

Local-day logic takes an injected clock and zone, so tests run in UTC from one place
(`vitest.config.mts`; `playwright.config.ts` for e2e) instead of per-script environment variables.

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

## 8. No mutation testing yet

- **Decision.** Coverage is enforced at 100% with V8, but there is no Stryker run.
- **Why.** Mutation runs over the whole `lib/` tree are slow relative to the project's size, and
  assertions are reviewed through test-hygiene lint rules (`requireAssertions`, Vitest, Testing
  Library and Playwright plugins). Dead production code is caught by `knip --production`.
- **Revisit.** Add `@stryker-mutator/vitest-runner` on `lib/**` with a break threshold, run
  nightly rather than per pull request.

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
`npm run test:e2e` does not require extra browser downloads. WebKit is not included.

## 11. Trusted Types are not enforced yet

- **Context.** `require-trusted-types-for 'script'` hardens DOM XSS sinks.
- **Decision.** Not added to the CSP. The app never writes HTML from strings (model text renders
  as React text nodes; no `dangerouslySetInnerHTML`), but Next's Turbopack chunk loader assigns
  raw script URLs and the framework documents no Trusted Types policy, so enforcing it risks
  breaking hydration in production. `tests/unit/proxy.test.ts` records the omission.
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
which the nonce CSP would have to allow) for little gain over the operating-system setting.

## 15. Test seams marked `@internal`

A few pure functions (`createLogger`, `addressKey`, `dominantPollutant`, `isStagnant`,
`outdoorWindows`, `createWorkspaceStore`) are used inside their modules and exported only so unit
tests can exercise them directly. They carry `@internal` so `knip --production` treats them as test
seams rather than public API.
