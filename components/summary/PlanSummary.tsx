"use client";

import Link from "next/link";
import type { ReactElement } from "react";

import { PageHeading } from "@/components/PageHeading";
import { SummaryActions } from "@/components/summary/SummaryActions";
import { SummaryBody } from "@/components/summary/SummaryBody";
import { LoadingPlaceholder } from "@/components/ui/LoadingPlaceholder";
import { EYEBROW, TEXT_LINK } from "@/components/ui/styles";
import { useWorkspace } from "@/components/useWorkspace";

/** Fridge-door view of the plan with print, share, export and clear. */
export const PlanSummary = (): ReactElement => {
  const { status, workspace, dispatch } = useWorkspace();
  if (status === "loading") {
    return <LoadingPlaceholder label="your summary" className="min-h-screen" />;
  }
  return (
    <div className="flex flex-col gap-4">
      <p className={EYEBROW}>{workspace === null ? "Summary" : workspace.intake.place.label}</p>
      <PageHeading>Clean-air plan summary</PageHeading>
      {workspace === null ? (
        <Link href="/" className={`${TEXT_LINK} w-fit`}>
          Create your clean-air plan
        </Link>
      ) : (
        <>
          <SummaryActions workspace={workspace} dispatch={dispatch} />
          <SummaryBody workspace={workspace} />
        </>
      )}
    </div>
  );
};
