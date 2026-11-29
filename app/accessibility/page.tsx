import type { Metadata } from "next";
import type { ReactElement } from "react";

import { PageHeading } from "@/components/PageHeading";
import { CARD_PADDED, EYEBROW, SECTION_HEADING, TEXT_LINK } from "@/components/ui/styles";
import { PAGE_TITLES } from "@/lib/messages";

export const metadata: Metadata = { title: PAGE_TITLES.accessibility };

const ISSUES_URL = "https://github.com/akshayurs/promptwars_6/issues";
const LAST_REVIEWED = "29 November 2026";

export default function AccessibilityPage(): ReactElement {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-3">
        <p className={EYEBROW}>Accessibility statement</p>
        <PageHeading>{PAGE_TITLES.accessibility}</PageHeading>
      </header>
      <section className={`${CARD_PADDED} flex flex-col gap-3 leading-relaxed`}>
        <h2 className={SECTION_HEADING}>Conformance status</h2>
        <p>
          ClearAir <strong>partially conforms</strong> to WCAG 2.2 level AA: most of it meets the
          standard, with the exceptions listed under known limitations. This statement was last
          reviewed on {LAST_REVIEWED}.
        </p>
        <h3 className="font-semibold">What we aim for</h3>
        <p>
          ClearAir aims to meet WCAG 2.2 level AA. You can use it with a keyboard alone, with a
          screen reader, zoomed to 400%, in dark mode or with your system&apos;s high-contrast
          colours. Charts always have a table with the same numbers, and the chart marks its
          thresholds with lines as well as colour.
        </p>
      </section>
      <section className={`${CARD_PADDED} flex flex-col gap-3 leading-relaxed`}>
        <h2 className={SECTION_HEADING}>Known limitations</h2>
        <ul className="list-disc pl-5">
          <li>Plan text is written by AI and may be harder to read than the rest of the app.</li>
          <li>The app is in English only.</li>
          <li>There is no in-app switch between light and dark themes; it follows your device.</li>
        </ul>
      </section>
      <section className={`${CARD_PADDED} flex flex-col gap-3 leading-relaxed`}>
        <h2 className={SECTION_HEADING}>Tell us about a problem</h2>
        <p>
          If something does not work for you, please{" "}
          <a href={ISSUES_URL} className={TEXT_LINK}>
            report it on the project&apos;s issue tracker
          </a>
          , saying which page you were on and what assistive technology you use. Please leave out
          personal or health details.
        </p>
      </section>
    </div>
  );
}
