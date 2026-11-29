# Accessibility

Target: WCAG 2.2 AA.

- **Structure:** skip link, `header`/`nav`/`main`/`footer` landmarks, one `h1` per page, nested
  headings, a page `<title>` per route, `lang="en"`.
- **Forms:** every control has a visible label; hints and errors are tied with `aria-describedby`
  and `aria-invalid`; failed submits move focus to an error summary whose items link to their
  fields; the intake groups fields in `fieldset`/`legend`; place matches are a native radio group.
- **Status and focus:** plan generation, refinement, air refresh, purifier sizing and the impact
  tally announce through polite live regions; blocking errors (the intake error summary, failed requests) use `role="alert"` and
  confirmations use `role="status"`; after client navigation
  focus moves to the page heading; busy buttons stay focusable (`aria-disabled`) and can be cancelled.
- **Not colour alone:** AQI categories show the number, a text label and a shape glyph; routine
  settings, impact kinds (Calculated / AI estimate) and cost tiers are text badges.
- **Charts:** the PM2.5 forecast bars are decorative (`aria-hidden`), with the same data in a
  captioned table behind a disclosure.
- **Keyboard:** Radix Tabs (arrow keys between plan sections), native checkboxes, radios and
  selects; visible focus rings; buttons, tabs, radios and nav links are at least 44 px tall, and inline links
  meet the WCAG 2.2 minimum target size of 24×24 px.
- **Adaptation:** reflows to 320 px, respects `prefers-reduced-motion`, `prefers-color-scheme` and
  forced colours.
- **Verification:** axe-core scans in Playwright on `/`, `/plan` (every tab), `/plan/summary`, `/methodology`,
  `/accessibility` and the 404 page, desktop and mobile, plus the intake
  with errors, a refine failure, dark colour scheme and forced colours; end-to-end tests (dark, forced colours and 320 px reflow include the
  statement and methodology pages) cover a keyboard-only journey (skip link, form, tabs with arrow keys), 320 px reflow without horizontal
  scrolling and reduced motion; component tests query by role and accessible name.

## Known limitations

- Automated checks (axe-core) find only a share of WCAG issues; there has been no manual screen
  reader or voice-control audit.
- The interface and the AI-written plan are English only; the plan language is not detected or
  marked up separately if a household enters notes in another language.
- Colour-contrast is checked by axe in light and dark schemes only; forced-colours mode is checked
  for structure, not contrast, because the browser controls the palette.
- The in-app statement at [/accessibility](../app/accessibility/page.tsx) (linked from the footer)
  is the public place to report problems; it mirrors this page and should be updated with it.
