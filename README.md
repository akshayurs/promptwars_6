# ClearAir

A GenAI clean-air assistant for families and communities living through severe winter smog and
urban air pollution. ClearAir reads the **live air-quality forecast for your area**, combines it with
how your household lives (who is at home, heating, cooking fuel, trips, outdoor habits), and asks
Gemini for a plan for the next 24 hours:

- a **low-emission, low-exposure daily routine** timed around the forecast's cleanest hours;
- **indoor air-quality fixes** that suit your home and budget, plus a purifier sizing helper;
- **sustainable alternatives** to your current habits, each with its CO₂e effect;
- **health guidance** only for the vulnerable groups actually in your household;
- **community actions** neighbours, schools and resident groups can take together;

and it **explains the direct impact of every choice**: forecast PM2.5 at the hour you go out and how
much cleaner that is than the day's peak, CO₂e calculated from published emission factors (or
clearly labelled as an AI estimate), and a running tally of what your commitments add up to.

## Problem statement mapping

| Clause                                 | Feature                                                                                                 | Where                                                                                                              |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| GenAI-powered assistant                | Gemini 2.5 Flash writes and revises the plan with schema-constrained JSON                               | [lib/gemini.ts](lib/gemini.ts), [lib/prompts.ts](lib/prompts.ts)                                                   |
| families and communities               | household composition drives health guidance; Community tab                                             | [lib/household.ts](lib/household.ts), [components/plan/CommunityActions.tsx](components/plan/CommunityActions.tsx) |
| severe winter smog and urban pollution | live US AQI, PM2.5/PM10/NO₂/O₃/CO, WHO multiples, winter stagnation (calm wind + shallow mixing layer)  | [lib/air/](lib/air/), [components/plan/AirNowCard.tsx](components/plan/AirNowCard.tsx)                             |
| low-emission daily routines            | time-blocked routine placed in the forecast's cleanest hours, with per-item exposure                    | [lib/routine.ts](lib/routine.ts), [components/plan/RoutineList.tsx](components/plan/RoutineList.tsx)               |
| indoor air quality hacks               | indoor fixes with steps, cost, effort and impact; CADR purifier sizing                                  | [components/plan/IndoorHacks.tsx](components/plan/IndoorHacks.tsx), [lib/purifier.ts](lib/purifier.ts)             |
| sustainable alternatives               | swaps with calculated (transport) or estimated (other) CO₂e and exposure effect                         | [lib/impact.ts](lib/impact.ts), [components/plan/SwapsImpact.tsx](components/plan/SwapsImpact.tsx)                 |
| tailored to location and lifestyle     | geocoded place or device location (rounded to ~1 km) + lifestyle intake in every prompt                 | [lib/schema/intake.ts](lib/schema/intake.ts), [lib/promptBlocks.ts](lib/promptBlocks.ts)                           |
| clearly explaining the direct impact   | "why" on every item, exposure % vs peak, CO₂e basis, Calculated vs AI-estimate badges, commitment tally | [lib/impact.ts](lib/impact.ts), [components/plan/ImpactTally.tsx](components/plan/ImpactTally.tsx)                 |

## How it works

```
Browser                                   Server (Next.js route handlers)               External
───────                                   ───────────────────────────────               ────────
Intake form ── POST /api/places ───────▶  geocode (cached, validated) ─────────────▶  Open-Meteo Geocoding
            ── POST /api/plan ─────────▶  air snapshot (cache → fetch) ────────────▶  Open-Meteo Air Quality + Forecast
                                          prompt (data blocks) → Gemini JSON ──────▶  Gemini 2.5 Flash
                                          Zod (lenient) → normalise → ids
Workspace  ◀── { plan, air } ───────────
  ├─ deterministic: AQI band, WHO multiple, stagnation, clean/worst windows, exposure %, CO₂e, tally
  ├─ POST /api/refine  (what-if → revised plan, one-step undo, commitments carried by title)
  └─ POST /api/air     (refresh live data; exposure notes recalculate, no model call)
localStorage (versioned, validated on read)
```

- Air data is **always fetched on the server** from the saved coordinates; the model never sees
  client-supplied readings.
- Every number the user sees is either live data (with source and time), computed by a pure function
  from cited constants, or badged **AI estimate** with its stated basis.

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md),
[docs/IMPACT_METHODOLOGY.md](docs/IMPACT_METHODOLOGY.md), [SECURITY.md](SECURITY.md),
[docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md), [docs/TESTING.md](docs/TESTING.md).

## Stack

Next.js 16 (App Router, Turbopack), React 19, TypeScript (strict, `noUncheckedIndexedAccess`,
`exactOptionalPropertyTypes`), Tailwind CSS v4, Radix Tabs, Zod 4, `@google/genai`. Tests: Vitest +
React Testing Library, Playwright + axe-core. Node ≥ 22.12.

## Getting started

```bash
npm ci
cp .env.example .env.local   # then set GEMINI_API_KEY
npm run dev                  # http://localhost:3000
```

| Variable         | Required | Purpose                                                    |
| ---------------- | -------- | ---------------------------------------------------------- |
| `GEMINI_API_KEY` | yes      | Server-side Gemini key; validated at startup, never logged |

Open-Meteo needs no key.

## Scripts

| Script              | What it does                                                                  |
| ------------------- | ----------------------------------------------------------------------------- |
| `npm run dev`       | Development server                                                            |
| `npm run build`     | Production build                                                              |
| `npm run lint`      | ESLint (typescript-eslint strict, sonarjs, jsx-a11y strict), zero warnings    |
| `npm run format`    | Prettier check                                                                |
| `npm run typecheck` | `tsc` for app and tests                                                       |
| `npm run test`      | Vitest unit, API and component tests with coverage thresholds                 |
| `npm run test:e2e`  | Playwright (desktop + mobile) with axe-core scans; network to `/api/*` mocked |
| `npm run knip`      | Unused files, exports and dependencies                                        |
| `npm run check`     | Everything above except e2e                                                   |

## Project layout

```
app/                 routes: / (intake), /plan (workspace), /plan/summary (print/export), api/*
components/intake/   intake form, place search, field groups, error summary
components/plan/     air card, forecast, routine, indoor, swaps, health, community, tally, refine
components/summary/  printable summary, export and clear
components/ui/       button, fields, alert, icons, shared class recipes
lib/schema/          Zod schemas: the single source of truth for types, validation and the model schema
lib/air/             Open-Meteo client, fetcher, cache, snapshot builder, derived air signals
lib/                 prompts, Gemini wrapper, service, impact maths, route pipeline, store
tests/               unit, api, components, e2e
```

## Data and privacy

- Precise coordinates never leave the browser: device location and geocoded places are rounded to
  two decimals (about 1 km).
- Nothing is stored on the server. The plan, intake and commitments live in `localStorage` under
  `clearair.workspace.v1`; the summary page clears it.
- Logs carry correlation ids, status codes and token counts only, never request bodies or prompts.

## Limitations

- Air data is modelled (CAMS via Open-Meteo, ~10–45 km grid), not a street-level sensor reading.
- Emission factors are averages; see [docs/IMPACT_METHODOLOGY.md](docs/IMPACT_METHODOLOGY.md).
- Health text is general guidance, not medical advice, and says so on screen.

## License

[MIT](LICENSE)
