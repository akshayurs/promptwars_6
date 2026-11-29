"use client";

import { useState } from "react";

import { usePendingRequest, type PendingRequest } from "@/components/usePendingRequest";
import { requestRefinement } from "@/lib/client";
import { LIMITS } from "@/lib/constants";
import { PLAN_LONG_WAIT } from "@/lib/messages";
import { RefineRequestSchema } from "@/lib/schema/api";
import type { Intake } from "@/lib/schema/intake";
import type { Plan } from "@/lib/schema/plan";
import type { WorkspaceAction } from "@/lib/workspace";

const PENDING_TEXTS = {
  pending: "Updating your plan with the latest air data…",
  longWait: PLAN_LONG_WAIT,
  cancelled: "Update cancelled. Your plan is unchanged.",
};

export type Refinement = {
  pending: PendingRequest;
  error: string;
  /** Counts failed sends, so the panel can move focus to the field each time one fails. */
  failures: number;
  notice: string;
  send: (instruction: string) => Promise<boolean>;
  undo: () => void;
};

/** Sends a follow-up request, applies the revised plan, and offers one-step undo. */
export const useRefine = (
  { intake, plan }: { intake: Intake; plan: Plan },
  dispatch: (action: WorkspaceAction) => void,
): Refinement => {
  const [error, setError] = useState("");
  const [failures, setFailures] = useState(0);
  const [notice, setNotice] = useState("");
  const fail = (message: string): false => {
    setError(message);
    setFailures((count) => count + 1);
    return false;
  };
  const pending = usePendingRequest(PENDING_TEXTS);

  const send = async (instruction: string): Promise<boolean> => {
    setNotice("");
    // The same rule the server applies to the instruction.
    if (!RefineRequestSchema.shape.instruction.safeParse(instruction).success) {
      return fail(`Write at least ${String(LIMITS.minInstructionChars)} characters.`);
    }
    setError("");
    const signal = pending.begin();
    const result = await requestRefinement({ intake, plan, instruction }, signal);
    if (!pending.settle(signal)) {
      return false;
    }
    if (!result.ok) {
      return fail(result.issues.instruction ?? result.message);
    }
    dispatch({ type: "refine", response: result.value });
    setNotice(
      result.value.reply ?? "Plan updated. Choices you made are kept where the same items remain.",
    );
    return true;
  };

  const undo = (): void => {
    dispatch({ type: "undo" });
    setNotice("Previous plan restored.");
  };

  return { pending, error, failures, notice, send, undo };
};
