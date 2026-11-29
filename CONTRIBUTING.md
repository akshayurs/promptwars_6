# Contributing

1. Use Node ≥ 22.12 (`.nvmrc`) and run `npm ci`.
2. Create `.env.local` with `GEMINI_API_KEY=<your key>` (see `.env.example` if present). Never
   commit it.
3. Branch from `main`; use [Conventional Commits](https://www.conventionalcommits.org/) such as
   `feat(air): show the hourly forecast`.
4. Before opening a pull request run `npm run check` and `npm run test:e2e`.

Code rules (enforced by ESLint and TypeScript): no `any`, no `console`, and inline `eslint-disable` comments are rejected by the linter
(`noInlineConfig`); files
under 150 lines, functions under 60, at most three parameters, cognitive complexity ≤ 10; magic
numbers get a name, with limits shared across modules in `lib/constants.ts` and purely local
presentation constants kept next to their component; pure functions take injectable clocks, ids and
`fetch`; model text is rendered only as text nodes; every number shown to users is live data,
computed from cited constants, or labelled as an AI estimate.

Test rules: the clock and timezone are fixed (UTC, set once in `vitest.config.mts`); unit tests have
no network (an unstubbed `fetch` throws) and fail on `console.error`, including React `act`
warnings; Playwright tests fail on console errors, page errors and CSP violations. Exports used only
by tests are reported by `npm run knip:prod`, so delete dead production code rather than testing it.

Decisions with trade-offs live in [docs/DECISIONS.md](docs/DECISIONS.md); update it when you change one.
