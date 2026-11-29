import type { Metadata } from "next";
import type { ReactElement } from "react";

import { AirMethods } from "@/components/methodology/AirMethods";
import { ImpactMethods } from "@/components/methodology/ImpactMethods";
import { PageHeading } from "@/components/PageHeading";
import { EYEBROW } from "@/components/ui/styles";
import { PAGE_TITLES } from "@/lib/messages";

export const metadata: Metadata = { title: PAGE_TITLES.methodology };

export default function MethodologyPage(): ReactElement {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <header className="flex flex-col gap-3">
        <p className={EYEBROW}>Methodology</p>
        <PageHeading>{PAGE_TITLES.methodology}</PageHeading>
        <p className="text-lg text-ink-muted">
          Every number in a plan is live data, worked out by the app from the published figures
          below, or labelled as an AI estimate. The figures on this page come from the same code
          that does the sums.
        </p>
      </header>
      <AirMethods />
      <ImpactMethods />
    </div>
  );
}
