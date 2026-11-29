"use client";

import { useState } from "react";

import { usePendingRequest, type PendingRequest } from "@/components/usePendingRequest";
import { requestAir } from "@/lib/client";
import type { StoredWorkspace } from "@/lib/schema/workspace";
import type { WorkspaceAction } from "@/lib/workspace";

const PENDING_TEXTS = {
  pending: "Fetching the latest air data…",
  longWait: "The air-data service is slow right now…",
  cancelled: "Refresh cancelled.",
};

export type AirRefresh = { pending: PendingRequest; message: string; refresh: () => void };

/**
 * Re-reads live air for the saved place; exposure notes recalculate, and the plan text stays (the
 * page then says the plan was written for older air).
 */
export const useAirRefresh = (
  workspace: StoredWorkspace,
  dispatch: (action: WorkspaceAction) => void,
): AirRefresh => {
  const [message, setMessage] = useState("");
  const pending = usePendingRequest(PENDING_TEXTS);
  const run = async (): Promise<void> => {
    setMessage("");
    const signal = pending.begin();
    const result = await requestAir(workspace.intake.place, signal);
    if (!pending.settle(signal)) {
      return;
    }
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    if (result.value.fetchedAt === workspace.air.fetchedAt) {
      setMessage("Already up to date: no newer air data yet.");
      return;
    }
    dispatch({ type: "updateAir", air: result.value });
    setMessage("Air data updated.");
  };
  return {
    pending,
    message,
    refresh: () => {
      void run();
    },
  };
};
