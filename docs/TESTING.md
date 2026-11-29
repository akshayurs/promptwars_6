# Testing

| Suite      | Runner                | Scope                                                                                                                                                                                                 |
| ---------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit       | Vitest (node)         | every `lib/` module: air signals, Open-Meteo client and cache, impact maths, prompts, schemas, Gemini wrapper, service, reducer, client                                                               |
| API        | Vitest (node)         | the shared route pipeline (403/413/415/400/429/499/500/502/503/504, headers, no leakage) and every route handler including 405s                                                                       |
| DOM        | Vitest (jsdom)        | storage, store, export, and components with React Testing Library + user-event                                                                                                                        |
| End-to-end | Playwright + axe-core | flows, upstream failures, geolocation, persistence, keyboard-only, 320 px reflow, reduced motion; zero axe violations in light, dark and forced colours; `/api/*` intercepted (not `/api/csp-report`) |

Conventions:

- Deterministic: the clock is fixed (`tests/setup.clock.ts`), ids come from `sequentialIds()`, and
  the timezone is UTC, set once in `vitest.config.mts` (and `playwright.config.ts` for e2e).
- Traps in `tests/setup.ts`: `fetch` throws unless a test stubs it, and any `console.error`
  (including React `act` warnings) fails the test. Playwright tests fail on console errors, page
  errors and CSP violations via the auto fixture in `tests/e2e/fixtures.ts`; a test expecting
  an error status opts out with `guard.allow(...)`.
- Fixtures: `tests/fixtures.ts` models a real smog day (cleanest 13:00–15:00, smokiest evening) and
  is validated against the schemas so it cannot drift; `tests/components/fixtures.ts` holds the
  smaller component-specific variants built on it.
- Lint: Vitest, Testing Library, jest-dom and Playwright ESLint plugins apply only to tests.
- Production-only dead code: `npm run knip:prod` ignores tests as usage.
- CI also emits JUnit files and GitHub annotations; Firefox joins the e2e run in CI.
- Property-based tests (fast-check) for parsers and pure rules: `tests/unit/properties.test.ts`.
- Mutation testing: `npm run mutation` (Stryker on `lib/**`, nightly and manual workflow).
- Test order is shuffled; a failing run prints its seed (reproduce with `--sequence.seed`).
- Not done: an e2e success path through the real plan route, WebKit (see [DECISIONS.md](DECISIONS.md)).
- Tests are named by behaviour; no snapshot-only tests; `expect.requireAssertions` is on.
- Coverage is measured with V8 and enforced by thresholds in `vitest.config.mts`.

```bash
npm run test       # unit + API + DOM with coverage
npm run test:e2e   # builds, serves on :3100, runs Playwright (E2E_ALL_BROWSERS=1 adds Firefox)
```
