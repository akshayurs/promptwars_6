# Architecture

## Layers

| Layer        | Responsibility                                                                                                                                                       | Files                                                                                                                                                                                                                                                  |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Schemas      | Zod schemas are the single source for types, form and API validation, stored data and the Gemini response schema                                                     | `lib/schema/*`                                                                                                                                                                                                                                         |
| Air data     | Geocoding and air/weather fetches with timeouts, one retry, size caps, Zod validation and a TTL+LRU cache                                                            | `lib/air/fetchJson.ts`, `lib/air/openMeteo.ts`, `lib/air/openMeteoSchemas.ts`, `lib/air/cache.ts`, `lib/air/singleFlight.ts`, `lib/upstream.ts`                                                                                                        |
| Air signals  | Pure functions: snapshot join, AQI band, WHO multiples, stagnation, windows, exposure                                                                                | `lib/air/snapshot.ts`, `lib/air/describe.ts`, `lib/aqi.ts`, `lib/routine.ts`                                                                                                                                                                           |
| Impact       | Pure functions over cited constants: swap CO₂e, tally, purifier CADR                                                                                                 | `lib/emissionFactors.ts`, `lib/impact.ts`, `lib/purifier.ts`                                                                                                                                                                                           |
| Generation   | Prompt builders (pure), Gemini wrapper (structured output, safety settings, one retry on a malformed reply or, after 1.5 s, on a busy 429/503), plan normalisation   | `lib/prompts.ts`, `lib/promptBlocks.ts`, `lib/gemini.ts`, `lib/geminiResponse.ts`, `lib/plan.ts`                                                                                                                                                       |
| Use cases    | `places`, `air`, `plan`, `refine`; air is always fetched server-side                                                                                                 | `lib/service.ts`                                                                                                                                                                                                                                       |
| HTTP         | One POST pipeline: same-site check → rate limit → capped JSON body → Zod → in-flight cap → timeout tied to the client connection → typed errors with correlation ids | `lib/api/route.ts`, `lib/api/responses.ts`, `lib/api/rejections.ts`, `lib/api/failures.ts`, `lib/api/capacity.ts`, `lib/api/postOnly.ts`, `lib/api/cspReport.ts`, `lib/http.ts`, `lib/clientAddress.ts`, `lib/rateLimit.ts`, `lib/concurrencyLimit.ts` |
| Composition  | Lazily built singletons (Gemini client, air client, limiters)                                                                                                        | `lib/api/deps.ts`                                                                                                                                                                                                                                      |
| Client state | Pure reducer + external store (`useSyncExternalStore`) persisted to localStorage, synced across tabs                                                                 | `lib/workspace.ts`, `lib/workspaceStore.ts`, `lib/storage.ts`                                                                                                                                                                                          |
| UI           | Server Components for pages; client components only for interactive leaves                                                                                           | `app/*`, `components/*`                                                                                                                                                                                                                                |

## Key decisions

- **Live data over model knowledge.** The model never guesses the air: it receives the current
  readings, derived signals and the hourly PM2.5 forecast in a delimited `<air_data>` block, and the
  UI re-derives every number from the same snapshot.
- **Calculated vs generated impact.** Transport swaps carry structured `fromMode/toMode/kmPerWeek`;
  the app computes CO₂e from a factor table (Strategy-style lookup, no branching per mode). Other
  swaps carry an explicit model estimate and basis and are badged as such.
- **Strict at rest, lenient at the model boundary.** Plan schemas are built from factory objects:
  strict factories validate stored data and requests; "described" factories produce the Gemini JSON
  schema (Gemini rejects length/count keywords, so limits travel as descriptions); lenient factories
  truncate over-long text, slice long lists, clamp numbers and pad `7:05` to `07:05` instead of
  failing a whole plan.
- **Deterministic guards after generation.** `normalisePlan` sorts the routine, keeps one health
  note per group that is actually in the household, and keeps costing fields consistent with the
  swap category.
- **The routine reads in the order it happens.** The plan covers the next 24 hours, so the list
  starts at the current local hour at the household's place and marks earlier clock times as
  tomorrow (`orderFromNow` in `lib/routine.ts`).
- **Refinement keeps the household's choices.** New ids are issued on each refinement; commitments
  follow items whose title is unchanged; the previous plan is kept for one-step undo.
- **Nonce CSP.** `proxy.ts` issues a per-request nonce; the root layout awaits `connection()` so
  pages render per request. Charts use SVG attributes, not inline styles, so `style-src` stays
  nonce-only.

## Complexity

All derived values are linear in at most 24 forecast hours and at most 14 routine items or 8 swaps.
One model call per user action; air lookups are O(1) cache hits within 15 minutes per ~1 km cell,
with memory bounded by an LRU cap (500 entries) and rate-limiter key caps (10 000).
