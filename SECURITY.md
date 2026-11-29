# Security

## Reporting

Please report vulnerabilities privately through GitHub Security Advisories on this repository rather
than in a public issue.

## Threat model and controls

| Threat                                 | Control                                                                                                                                                                                                           | Where                                                             |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| API key exposure                       | Key read only in server modules marked `server-only`; validated at startup without echoing it; never logged or returned                                                                                           | `lib/env.ts`, `lib/api/deps.ts`, `instrumentation.ts`             |
| Quota abuse from other sites           | `Sec-Fetch-Site` / `Origin` same-origin check on every POST                                                                                                                                                       | `lib/http.ts`                                                     |
| Abuse and cost amplification           | Token-bucket rate limits (separate model and data buckets), per-client in-flight cap, LRU-capped keys, IETF `RateLimit` headers, `Retry-After`                                                                    | `lib/rateLimit.ts`, `lib/concurrencyLimit.ts`, `lib/api/route.ts` |
| Oversized or malformed input           | JSON media type required, streamed body cap (64 KB), strict Zod schemas with length/range/enum limits, control and bidi characters stripped                                                                       | `lib/http.ts`, `lib/schema/*`, `lib/sanitize.ts`                  |
| SSRF                                   | Outbound calls only to fixed Open-Meteo origins; parameters encoded with `URLSearchParams`; user input never chooses a host or path                                                                               | `lib/air/openMeteo.ts`, `lib/air/fetchJson.ts`                    |
| Untrusted upstream data                | Response size cap, JSON parse guarded, Zod validation, per-attempt timeout, one bounded retry                                                                                                                     | `lib/air/fetchJson.ts`                                            |
| Prompt injection                       | User text only inside delimited data blocks with `<`/`>` neutralised; system instruction treats blocks as data; schema-constrained output re-validated; air data fetched server-side, never taken from the client | `lib/promptBlocks.ts`, `lib/prompts.ts`, `lib/service.ts`         |
| XSS                                    | Model and user text rendered only as React text nodes; no `dangerouslySetInnerHTML`; nonce-based CSP with `strict-dynamic`, `object-src 'none'`, `frame-ancestors 'none'`                                         | `proxy.ts`                                                        |
| Clickjacking, sniffing, referrer leaks | `X-Frame-Options: DENY`, `nosniff`, strict `Referrer-Policy`, HSTS, COOP/CORP, `Permissions-Policy` (geolocation self only)                                                                                       | `next.config.ts`                                                  |
| Error leakage                          | Generic messages with correlation ids; no stack traces or upstream bodies; JSON responses carry `Cache-Control: no-store` and a locked-down CSP                                                                   | `lib/api/route.ts`, `lib/api/responses.ts`                        |
| Location privacy                       | Coordinates rounded to ~1 km in the browser and again on the server; nothing persisted server-side                                                                                                                | `lib/geo.ts`, `components/intake/usePlaceSearch.ts`               |
| Corrupt local data                     | `localStorage` reads validated with Zod; invalid or old-version data discarded                                                                                                                                    | `lib/storage.ts`                                                  |
| Log privacy                            | JSON-lines logger whose fields are ids, codes, counts and durations only                                                                                                                                          | `lib/logger.ts`                                                   |

## Dependencies

Pinned versions with a committed lockfile; Dependabot, CodeQL and dependency review run in CI
(`.github/`). CI installs with `npm ci --ignore-scripts`, verifies registry signatures
(`npm audit signatures`) and fails on any moderate-or-higher `npm audit` finding, development
dependencies included. A scoped `overrides` entry in `package.json` pins a patched `minimatch` for
`eslint-plugin-sonarjs`.

## Deployment notes

- Rate limits are per server instance (in memory). Behind a shared proxy, set
  `TRUST_PROXY_HEADERS=true` only if that proxy overwrites `X-Forwarded-For`; otherwise leave it unset
  so a client cannot choose its own rate-limit bucket. See [docs/DECISIONS.md](docs/DECISIONS.md).
- There is no CAPTCHA by design; set a spend cap on the Gemini key.
