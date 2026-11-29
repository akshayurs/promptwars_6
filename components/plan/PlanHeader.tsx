"use client";

import Link from "next/link";
import { memo, type ReactElement } from "react";

import { ageText } from "@/components/plan/freshness";
import { PageHeading } from "@/components/PageHeading";
import { PrinterIcon, UsersIcon } from "@/components/ui/Icons";
import { EYEBROW, TEXT_LINK } from "@/components/ui/styles";
import { useNow } from "@/components/useNow";

const LINK = `${TEXT_LINK} flex min-h-11 w-fit items-center gap-1.5`;

type PlanHeaderProps = {
  placeLabel: string;
  headline: string;
  overview: string;
  planWrittenAt: string | undefined;
};

// Only this line follows the clock, so the minute tick re-renders nothing else.
const PlanAge = ({ writtenAt }: { writtenAt: string }): ReactElement => (
  <p className="text-sm text-ink-muted">Plan written {ageText(writtenAt, useNow())}.</p>
);

/** Headline, overview, the plan's age, and the ways to print it or change the household. */
export const PlanHeader = memo(function PlanHeader({
  placeLabel,
  headline,
  overview,
  planWrittenAt,
}: PlanHeaderProps): ReactElement {
  return (
    <header className="flex flex-col gap-2">
      <p className={EYEBROW}>Clean-air plan · {placeLabel}</p>
      <PageHeading>{headline}</PageHeading>
      <p className="max-w-3xl text-ink-muted">{overview}</p>
      {planWrittenAt === undefined ? null : <PlanAge writtenAt={planWrittenAt} />}
      <div className="flex flex-wrap gap-x-6">
        <Link href="/plan/summary" className={LINK}>
          <PrinterIcon className="size-4" /> Printable summary
        </Link>
        <Link href="/" className={LINK}>
          <UsersIcon className="size-4" /> Edit household details
        </Link>
      </div>
    </header>
  );
});
