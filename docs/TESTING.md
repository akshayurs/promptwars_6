# Testing

| Suite      | Runner                | Scope                                                                                                                                   |
| ---------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Unit       | Vitest (node)         | every `lib/` module: air signals, Open-Meteo client and cache, impact maths, prompts, schemas, Gemini wrapper, service, reducer, client |
| API        | Vitest (node)         | the shared route pipeline (403/413/415/400/429/499/500/502/503/504, headers, no leakage) and every route handler including 405s         |
| DOM        | Vitest (jsdom)        | storage, store, export, and components with React Testing Library + user-event                                                          |
| End-to-end | Playwright + axe-core | full flows on desktop and mobile with `/api/*` intercepted; zero axe violations                                                         |

Conventions:

- Deterministic: the clock is fixed (`tests/setup.clock.ts`), ids come from `sequentialIds()`,
  network is always stubbed, `TZ=UTC`.
- Shared fixtures in `tests/fixtures.ts` model a real smog day (cleanest 13:00–15:00, smokiest
  evening) and are validated against the schemas so they cannot drift.
- Tests are named by behaviour; no snapshot-only tests; `expect.requireAssertions` is on.
- Coverage is measured with V8 and enforced by thresholds in `vitest.config.mts`.

```bash
npm run test       # unit + API + DOM with coverage
npm run test:e2e   # builds, serves on :3100, runs Playwright
```
