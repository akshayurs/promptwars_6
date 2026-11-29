import Link from "next/link";
import type { ReactElement } from "react";

import { ageText } from "@/components/plan/freshness";
import { PageHeading } from "@/components/PageHeading";
import { PrinterIcon, UsersIcon } from "@/components/ui/Icons";
import { EYEBROW, TEXT_LINK } from "@/components/ui/styles";
import type { StoredWorkspace } from "@/lib/schema/workspace";

const LINK = `${TEXT_LINK} flex min-h-11 w-fit items-center gap-1.5`;

/** Headline, overview, the plan's age, and the ways to print it or change the household. */
export const PlanHeader = ({
  workspace,
  now,
}: {
  workspace: StoredWorkspace;
  now: number;
}): ReactElement => (
  <header className="flex flex-col gap-2">
    <p className={EYEBROW}>Clean-air plan · {workspace.intake.place.label}</p>
    <PageHeading>{workspace.plan.headline}</PageHeading>
    <p className="max-w-3xl text-ink-muted">{workspace.plan.overview}</p>
    {workspace.planWrittenAt === undefined ? null : (
      <p className="text-sm text-ink-muted">
        Plan written {ageText(workspace.planWrittenAt, now)}.
      </p>
    )}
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
