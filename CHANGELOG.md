# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- `GEMINI_MODEL` (model override) and `TRUST_PROXY_HEADERS` (trust `X-Forwarded-For` only behind your
  own proxy) environment variables.
- Geocoding cache and PM10, NO₂ and O₃ readings alongside PM2.5 in the air card.
- Property-based tests (fast-check), a nightly Stryker mutation workflow on `lib/**`, shuffled test
  order, and a `console.warn` trap.
- `docs/DECISIONS.md` recording deliberate trade-offs; verification and demo evidence in the README.
- `knip --production` gate (`npm run knip:prod`), test-hygiene ESLint plugins (Vitest, Testing
  Library, jest-dom, Playwright), `npm audit signatures` and a Node 24 compatibility job in CI.
- E2E coverage for upstream failures, device location, persistence, keyboard-only use, 320 px
  reflow, reduced motion, dark and forced-colour axe scans, and a console/CSP-violation guard.

### Changed

- Unit tests now fail on unstubbed `fetch` and on `console.error` (including React `act` warnings).
- CI reads the Node version from `.nvmrc`, installs without lifecycle scripts, and publishes JUnit
  results.
- `security.txt` points at this repository.

### Fixed

- Dev-dependency `minimatch` advisory (pinned patched version; `npm audit` is clean).
- Removed the unsupported "budget" claim and corrected documentation that overstated behaviour.

## [0.1.0] - 2026-11-29

### Added

- Intake for place (search or device location), household, home, heating, cooking fuel, trips and
  outdoor habits.
- Live air-quality snapshot from Open-Meteo with AQI band, WHO multiples, stagnation detection and
  cleanest/smokiest outdoor windows.
- Gemini-written 24-hour plan: routine, indoor fixes, swaps, health guidance and community actions.
- Exposure notes per routine item, calculated transport CO₂e, AI-estimate badges, commitment tally,
  purifier sizing.
- What-if refinement with undo, air refresh, printable summary, JSON export.

[Unreleased]: https://github.com/akshayurs/promptwars_6/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/akshayurs/promptwars_6/releases/tag/v0.1.0
