"use client";

import Link from "next/link";
import { useCallback, useMemo, type ReactElement } from "react";

import { PageHeading } from "@/components/PageHeading";
import { AirFreshness } from "@/components/plan/AirFreshness";
import { AirNowCard } from "@/components/plan/AirNowCard";
import { ageText } from "@/components/plan/freshness";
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
import { useNow } from "@/components/useNow";
import { useWorkspace } from "@/components/useWorkspace";
import { summarizeAir } from "@/lib/air/describe";
import type { StoredWorkspace } from "@/lib/schema/workspace";
import type { WorkspaceAction } from "@/lib/workspace";

type PlanViewProps = { workspace: StoredWorkspace; dispatch: (action: WorkspaceAction) => void };

const RefreshAir = ({ refresh }: { refresh: AirRefresh }): ReactElement => (
  <div className="flex flex-col items-start gap-1 sm:items-end">
    <Button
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
  const now = useNow();
  const refresh = useAirRefresh(workspace, dispatch);
  // Derived once per data change and shared, not rebuilt by every child on every render.
  const committed = useMemo(() => new Set(workspace.commitments), [workspace.commitments]);
  const summary = useMemo(() => summarizeAir(workspace.air), [workspace.air]);
  const toggle = useCallback(
    (id: string) => {
      dispatch({ type: "toggleCommitment", id });
    },
    [dispatch],
  );
  return (
    <div className="flex flex-col gap-6">
      <PlanHeader workspace={workspace} now={now} />
      <AirFreshness workspace={workspace} refresh={refresh} now={now} />
      <AirNowCard
        air={workspace.air}
        summary={summary}
        updated={`Updated ${ageText(workspace.air.fetchedAt, now)}`}
        actions={<RefreshAir refresh={refresh} />}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <PlanTabs workspace={workspace} committed={committed} onToggle={toggle} />
        <div className="flex flex-col gap-6">
          <ImpactTally plan={workspace.plan} committed={committed} />
          <RefinePanel workspace={workspace} summary={summary} dispatch={dispatch} />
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
