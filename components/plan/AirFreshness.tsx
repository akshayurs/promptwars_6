"use client";

import type { ReactElement, RefObject } from "react";

import { ageText, minutesSince, STALE_AFTER_MINUTES } from "@/components/plan/freshness";
import type { AirRefresh } from "@/components/plan/useAirRefresh";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useNow } from "@/components/useNow";

type AirFreshnessProps = {
  fetchedAt: string;
  planWrittenAt: string | undefined;
  refresh: AirRefresh;
  /** The always-present "Refresh air data" button, which keeps focus once this banner goes. */
  refreshButton: RefObject<HTMLButtonElement | null>;
};

/**
 * Warns when the air data is old, and when the plan text was written for older air. The status
 * container stays mounted, so a warning that appears while the page is open is announced.
 */
export const AirFreshness = ({
  fetchedAt,
  planWrittenAt,
  refresh,
  refreshButton,
}: AirFreshnessProps): ReactElement => {
  const now = useNow();
  const stale = minutesSince(fetchedAt, now) > STALE_AFTER_MINUTES;
  const writtenBeforeAir =
    planWrittenAt !== undefined && Date.parse(planWrittenAt) < Date.parse(fetchedAt);
  return (
    <div role="status" className="flex flex-col gap-3">
      {stale ? (
        <Alert tone="warning" title="This air data may be out of date" live={false}>
          <p>
            It was fetched {ageText(fetchedAt, now)}. Smog changes hour by hour, so get the latest
            before you plan time outside.
          </p>
          <Button
            variant="secondary"
            className="mt-2"
            onClick={() => {
              refreshButton.current?.focus();
              refresh.refresh();
            }}
          >
            Get the latest air data
          </Button>
        </Alert>
      ) : null}
      {writtenBeforeAir ? (
        <Alert tone="info" live={false}>
          This plan was written {ageText(planWrittenAt, now)}, before the latest air data. The air
          card and exposure notes are current; ask a what-if to rewrite the plan for them.
        </Alert>
      ) : null}
    </div>
  );
};
