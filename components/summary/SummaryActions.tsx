"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactElement } from "react";

import { Button } from "@/components/ui/Button";
import { DownloadIcon, PrinterIcon, ShareIcon, TrashIcon } from "@/components/ui/Icons";
import {
  downloadJson,
  exportFileName,
  exportJson,
  shareText,
  summaryText,
  type ShareOutcome,
} from "@/lib/export";
import { APP_NAME } from "@/lib/messages";
import type { StoredWorkspace } from "@/lib/schema/workspace";
import type { WorkspaceAction } from "@/lib/workspace";

type SummaryActionsProps = {
  workspace: StoredWorkspace;
  dispatch: (action: WorkspaceAction) => void;
};

const SHARE_MESSAGES: Record<ShareOutcome, string> = {
  shared: "Plan shared.",
  copied: "Plan copied. Paste it into a message to family or neighbours.",
  cancelled: "",
  failed: "Sharing is not available here. Use Print or Export instead.",
};

const CONFIRM_MESSAGE = "Press again to delete the plan from this browser. This cannot be undone.";

/** Print, share, export and clear; clearing asks for a second click before deleting the plan. */
export const SummaryActions = ({ workspace, dispatch }: SummaryActionsProps): ReactElement => {
  const router = useRouter();
  // No time limit: the confirmation disarms only when focus leaves the button or on Escape.
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState("");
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
          void shareText(`${APP_NAME} plan`, summaryText(workspace)).then((outcome) => {
            setMessage(SHARE_MESSAGES[outcome]);
          });
        }}
      >
        <ShareIcon className="size-4" /> Share
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          downloadJson(exportJson(workspace), exportFileName(workspace));
        }}
      >
        <DownloadIcon className="size-4" /> Export JSON
      </Button>
      <Button
        variant="danger"
        onBlur={() => {
          setConfirming(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setConfirming(false);
          }
        }}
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
        {confirming ? CONFIRM_MESSAGE : message}
      </p>
    </div>
  );
};
