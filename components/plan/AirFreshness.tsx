import type { ReactElement } from "react";

import { ageText, minutesSince, STALE_AFTER_MINUTES } from "@/components/plan/freshness";
import type { AirRefresh } from "@/components/plan/useAirRefresh";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import type { StoredWorkspace } from "@/lib/schema/workspace";

type AirFreshnessProps = { workspace: StoredWorkspace; refresh: AirRefresh; now: number };

/** When the plan was written, if that was before the air data now shown. */
const writtenBeforeAir = ({ planWrittenAt, air }: StoredWorkspace): string | null =>
  planWrittenAt !== undefined && Date.parse(planWrittenAt) < Date.parse(air.fetchedAt)
    ? planWrittenAt
    : null;

/** Warns when the air data is old, and when the plan text was written for older air. */
export const AirFreshness = ({
  workspace,
  refresh,
  now,
}: AirFreshnessProps): ReactElement | null => {
  const { air } = workspace;
  const stale = minutesSince(air.fetchedAt, now) > STALE_AFTER_MINUTES;
  const writtenAt = writtenBeforeAir(workspace);
  if (!stale && writtenAt === null) {
    return null;
  }
  return (
    <div className="flex flex-col gap-3">
      {stale ? (
        <Alert tone="warning" title="This air data may be out of date" live={false}>
          <p>
            It was fetched {ageText(air.fetchedAt, now)}. Smog changes hour by hour, so get the
            latest before you plan time outside.
          </p>
          <Button
            variant="secondary"
            className="mt-2"
            busy={refresh.pending.busy}
            busyLabel="Refreshing…"
            onClick={refresh.refresh}
          >
            Get the latest air data
          </Button>
        </Alert>
      ) : null}
      {writtenAt === null ? null : (
        <Alert tone="info" live={false}>
          This plan was written {ageText(writtenAt, now)}, before the latest air data. The air card
          and exposure notes are current; ask a what-if to rewrite the plan for them.
        </Alert>
      )}
    </div>
  );
};
