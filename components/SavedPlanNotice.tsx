"use client";

import Link from "next/link";
import type { ReactElement } from "react";

import { Alert } from "@/components/ui/Alert";
import { TEXT_LINK } from "@/components/ui/styles";
import { useWorkspace } from "@/components/useWorkspace";

/** Points back to the plan already saved in this browser, if any. */
export const SavedPlanNotice = (): ReactElement | null => {
  const { workspace } = useWorkspace();
  if (workspace === null) {
    return null;
  }
  return (
    <Alert tone="info" live={false}>
      You have a saved plan for {workspace.intake.place.label}.{" "}
      <Link href="/plan" className={TEXT_LINK}>
        Open your plan
      </Link>{" "}
      or fill in the form to start a new one.
    </Alert>
  );
};
