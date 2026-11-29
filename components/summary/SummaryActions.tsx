"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactElement } from "react";

import { Button } from "@/components/ui/Button";
import { DownloadIcon, PrinterIcon, TrashIcon } from "@/components/ui/Icons";
import { downloadText, exportFileName, exportJson } from "@/lib/export";
import type { StoredWorkspace } from "@/lib/schema/workspace";
import type { WorkspaceAction } from "@/lib/workspace";

type SummaryActionsProps = {
  workspace: StoredWorkspace;
  dispatch: (action: WorkspaceAction) => void;
};

/** Print, export and clear; clearing asks for a second click before deleting the saved plan. */
export const SummaryActions = ({ workspace, dispatch }: SummaryActionsProps): ReactElement => {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="print-hidden flex flex-wrap gap-2">
      <Button
        onClick={() => {
          window.print();
        }}
      >
        <PrinterIcon className="size-4" /> Print
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          downloadText(exportJson(workspace), exportFileName(workspace));
        }}
      >
        <DownloadIcon className="size-4" /> Export JSON
      </Button>
      <Button
        variant="danger"
        onClick={() => {
          if (!confirming) {
            setConfirming(true);
            return;
          }
          dispatch({ type: "clear" });
          router.push("/");
        }}
      >
        <TrashIcon className="size-4" />{" "}
        {confirming ? "Confirm: delete saved plan" : "Clear saved plan"}
      </Button>
      <p role="status" className="basis-full text-sm text-ink-muted">
        {confirming
          ? "Press again to delete the plan from this browser. This cannot be undone."
          : ""}
      </p>
    </div>
  );
};
