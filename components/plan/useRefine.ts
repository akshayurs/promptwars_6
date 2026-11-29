"use client";

import { useState } from "react";

import { usePendingRequest, type PendingRequest } from "@/components/usePendingRequest";
import { requestRefinement } from "@/lib/client";
import { LIMITS } from "@/lib/constants";
import type { StoredWorkspace } from "@/lib/schema/workspace";
import type { WorkspaceAction } from "@/lib/workspace";

const PENDING_TEXTS = {
  pending: "Updating your plan with the latest air data…",
  longWait: "Still working. This usually takes 15 to 30 seconds.",
  cancelled: "Update cancelled. Your plan is unchanged.",
};

export type Refinement = {
  pending: PendingRequest;
  error: string;
  notice: string;
  send: (instruction: string) => Promise<boolean>;
  undo: () => void;
};

/** Sends a follow-up request, applies the revised plan, and offers one-step undo. */
export const useRefine = (
  workspace: StoredWorkspace,
  dispatch: (action: WorkspaceAction) => void,
): Refinement => {
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const pending = usePendingRequest(PENDING_TEXTS);

  const send = async (instruction: string): Promise<boolean> => {
    setNotice("");
    if (instruction.trim().length < LIMITS.minInstructionChars) {
      setError(`Write at least ${String(LIMITS.minInstructionChars)} characters.`);
      return false;
    }
    setError("");
    const signal = pending.begin();
    const { intake, plan } = workspace;
    const result = await requestRefinement({ intake, plan, instruction }, signal);
    if (!pending.settle(signal)) {
      return false;
    }
    if (!result.ok) {
      setError(result.issues.instruction ?? result.message);
      return false;
    }
    dispatch({ type: "refine", response: result.value });
    setNotice("Plan updated. Choices you made are kept where the same items remain.");
    return true;
  };

  const undo = (): void => {
    dispatch({ type: "undo" });
    setNotice("Previous plan restored.");
  };

  return { pending, error, notice, send, undo };
};
