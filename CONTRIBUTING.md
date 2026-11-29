# Contributing

1. Use Node ≥ 22.12 (`.nvmrc`) and run `npm ci`.
2. Create `.env.local` from `.env.example` with a `GEMINI_API_KEY`.
3. Branch from `main`; use [Conventional Commits](https://www.conventionalcommits.org/) such as
   `feat(air): show the hourly forecast`.
4. Before opening a pull request run `npm run check` and `npm run test:e2e`.

Code rules (enforced by ESLint and TypeScript): no `any`, no `eslint-disable`, no `console`; files
under 150 lines, functions under 60, at most three parameters, cognitive complexity ≤ 10; every limit
or tunable in `lib/constants.ts`; pure functions take injectable clocks, ids and `fetch`; model text is
rendered only as text nodes; every number shown to users is live data, computed from cited constants,
or labelled as an AI estimate.
