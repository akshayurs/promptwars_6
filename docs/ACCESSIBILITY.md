# Accessibility

Target: WCAG 2.2 AA.

- **Structure:** skip link, `header`/`nav`/`main`/`footer` landmarks, one `h1` per page, ordered
  headings, a page `<title>` per route, `lang="en"`.
- **Forms:** every control has a visible label; hints and errors are tied with `aria-describedby`
  and `aria-invalid`; failed submits move focus to an error summary whose items link to their
  fields; the intake groups fields in `fieldset`/`legend`; place matches are a native radio group.
- **Status and focus:** plan generation, refinement, air refresh, purifier sizing and the impact
  tally announce through polite live regions; errors use `role="alert"`; after client navigation
  focus moves to the page heading; busy buttons stay focusable (`aria-disabled`) and can be cancelled.
- **Not colour alone:** AQI categories show the number, a text label and a shape glyph; routine
  settings, impact kinds (Calculated / AI estimate) and cost tiers are text badges.
- **Charts:** the PM2.5 forecast bars are decorative (`aria-hidden`), with the same data in a
  captioned table behind a disclosure.
- **Keyboard:** Radix Tabs (arrow keys between plan sections), native checkboxes, radios and
  selects; visible focus rings; targets at least 44×44 px.
- **Adaptation:** reflows to 320 px, respects `prefers-reduced-motion`, `prefers-color-scheme` and
  forced colours.
- **Verification:** axe-core scans in Playwright on every page, desktop and mobile; component tests
  query by role and accessible name.
