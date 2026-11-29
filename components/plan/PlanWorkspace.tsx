"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef, type ReactElement, type RefObject } from "react";

import { PageHeading } from "@/components/PageHeading";
import { AirFreshness } from "@/components/plan/AirFreshness";
import { AirNowCard } from "@/components/plan/AirNowCard";
import { ImpactTally } from "@/components/plan/ImpactTally";
import { PlanHeader } from "@/components/plan/PlanHeader";
import { PlanTabs } from "@/components/plan/PlanTabs";
import { RefinePanel } from "@/components/plan/RefinePanel";
import { useAirRefresh, type AirRefresh } from "@/components/plan/useAirRefresh";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { RefreshIcon } from "@/components/ui/Icons";
import { PlanSkeleton } from "@/components/ui/LoadingPlaceholder";
import { TEXT_LINK } from "@/components/ui/styles";
import { useWorkspace } from "@/components/useWorkspace";
import { summarizeAir } from "@/lib/air/describe";
import type { StoredWorkspace } from "@/lib/schema/workspace";
import type { WorkspaceAction } from "@/lib/workspace";

type PlanViewProps = { workspace: StoredWorkspace; dispatch: (action: WorkspaceAction) => void };

const RefreshAir = ({
  refresh,
  buttonRef,
}: {
  refresh: AirRefresh;
  buttonRef: RefObject<HTMLButtonElement | null>;
}): ReactElement => (
  <div className="flex flex-col items-start gap-1 sm:items-end">
    <Button
      ref={buttonRef}
      variant="secondary"
      busy={refresh.pending.busy}
      busyLabel="Refreshing…"
      onClick={refresh.refresh}
    >
      <RefreshIcon className="size-4" /> Refresh air data
    </Button>
    <p role="status" className="text-xs text-ink-muted">
      {refresh.pending.statusText || refresh.message}
    </p>
  </div>
);

const PlanView = ({ workspace, dispatch }: PlanViewProps): ReactElement => {
  const { plan, air, intake } = workspace;
  const refresh = useAirRefresh(workspace, dispatch);
  const refreshButton = useRef<HTMLButtonElement>(null);
  // Derived once per data change and shared; the memoised panels get only what they show.
  const committed = useMemo(() => new Set(workspace.commitments), [workspace.commitments]);
  const summary = useMemo(() => summarizeAir(air), [air]);
  const toggle = useCallback(
    (id: string) => {
      dispatch({ type: "toggleCommitment", id });
    },
    [dispatch],
  );
  return (
    <div className="flex flex-col gap-6">
      <PlanHeader
        placeLabel={intake.place.label}
        headline={plan.headline}
        overview={plan.overview}
        planWrittenAt={workspace.planWrittenAt}
      />
      <AirFreshness
        fetchedAt={air.fetchedAt}
        planWrittenAt={workspace.planWrittenAt}
        refresh={refresh}
        refreshButton={refreshButton}
      />
      <AirNowCard
        air={air}
        summary={summary}
        actions={<RefreshAir refresh={refresh} buttonRef={refreshButton} />}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <PlanTabs plan={plan} air={air} intake={intake} committed={committed} onToggle={toggle} />
        <div className="flex flex-col gap-6">
          <ImpactTally plan={plan} committed={committed} />
          <RefinePanel
            intake={intake}
            plan={plan}
            canUndo={workspace.previous !== null}
            summary={summary}
            dispatch={dispatch}
          />
        </div>
      </div>
    </div>
  );
};

/** The saved plan, or a pointer back to the intake when this browser has none. */
export const PlanWorkspace = (): ReactElement => {
  const { status, workspace, saveFailed, dispatch } = useWorkspace();
  if (status === "loading") {
    return <PlanSkeleton label="your plan" />;
  }
  if (workspace === null) {
    return (
      <section className="flex flex-col gap-3">
        <PageHeading>No plan yet</PageHeading>
        <p className="text-ink-muted">Plans are saved only in this browser.</p>
        <Link href="/" className={`${TEXT_LINK} w-fit`}>
          Create your clean-air plan
        </Link>
      </section>
    );
  }
  return (
    <>
      {/* Always mounted, so the warning is announced when it appears. */}
      <div role="status">
        {saveFailed ? (
          <Alert tone="warning" live={false} className="mb-4">
            This browser did not let us save your latest change. It will be lost if you close the
            tab.
          </Alert>
        ) : null}
      </div>
      <PlanView workspace={workspace} dispatch={dispatch} />
    </>
  );
};
