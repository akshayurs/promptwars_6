"use client";

import Link from "next/link";
import type { ReactElement } from "react";

import { TEXT_LINK } from "@/components/ui/styles";
import { useWorkspace } from "@/components/useWorkspace";

/**
 * Points back to the plan already saved in this browser. The slot keeps its one-line height
 * whether or not there is a plan, so the form below never moves when the browser store loads.
 */
export const SavedPlanNotice = (): ReactElement => {
  const { workspace } = useWorkspace();
  return (
    <div className="flex min-h-11 items-center">
      {workspace === null ? null : (
        <p className="flex w-full min-w-0 items-center gap-2 rounded-xl border border-brand/35 bg-brand-soft px-4 py-2 text-sm">
          <span className="min-w-0 truncate">
            Form filled in from your saved plan for {workspace.intake.place.label}.
          </span>
          <Link href="/plan" className={`${TEXT_LINK} shrink-0`}>
            Open your plan
          </Link>
        </p>
      )}
    </div>
  );
};
