"use client";

import Link from "next/link";
import type { ReactElement } from "react";

import { AirNowCard } from "@/components/plan/AirNowCard";
import { ImpactTally } from "@/components/plan/ImpactTally";
import { PlanTabs } from "@/components/plan/PlanTabs";
import { RefinePanel } from "@/components/plan/RefinePanel";
import { useAirRefresh } from "@/components/plan/useAirRefresh";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { PrinterIcon, RefreshIcon } from "@/components/ui/Icons";
import { LazyFallback } from "@/components/ui/LazyFallback";
import { EYEBROW, PAGE_TITLE, TEXT_LINK } from "@/components/ui/styles";
import { useHeadingFocus } from "@/components/useHeadingFocus";
import { useWorkspace } from "@/components/useWorkspace";
import type { StoredWorkspace } from "@/lib/schema/workspace";
import type { WorkspaceAction } from "@/lib/workspace";

type PlanViewProps = { workspace: StoredWorkspace; dispatch: (action: WorkspaceAction) => void };

const RefreshAir = ({ workspace, dispatch }: PlanViewProps): ReactElement => {
  const { pending, message, refresh } = useAirRefresh(workspace, dispatch);
  return (
    <div className="flex flex-col items-start gap-1 sm:items-end">
      <Button variant="secondary" busy={pending.busy} busyLabel="Refreshing…" onClick={refresh}>
        <RefreshIcon className="size-4" /> Refresh air data
      </Button>
      <p role="status" className="text-xs text-ink-muted">
        {pending.statusText || message}
      </p>
    </div>
  );
};

const PlanView = ({ workspace, dispatch }: PlanViewProps): ReactElement => {
  const headingRef = useHeadingFocus();
  const toggle = (id: string): void => {
    dispatch({ type: "toggleCommitment", id });
  };
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <p className={EYEBROW}>Clean-air plan · {workspace.intake.place.label}</p>
        <h1 ref={headingRef} tabIndex={-1} className={PAGE_TITLE}>
          {workspace.plan.headline}
        </h1>
        <p className="max-w-3xl text-ink-muted">{workspace.plan.overview}</p>
        <Link
          href="/plan/summary"
          className={`${TEXT_LINK} flex min-h-11 w-fit items-center gap-1.5`}
        >
          <PrinterIcon className="size-4" /> Printable summary
        </Link>
      </header>
      <AirNowCard
        air={workspace.air}
        actions={<RefreshAir workspace={workspace} dispatch={dispatch} />}
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <PlanTabs workspace={workspace} onToggle={toggle} />
        <div className="flex flex-col gap-6">
          <ImpactTally plan={workspace.plan} committed={new Set(workspace.commitments)} />
          <RefinePanel workspace={workspace} dispatch={dispatch} />
        </div>
      </div>
    </div>
  );
};

/** The saved plan, or a pointer back to the intake when this browser has none. */
export const PlanWorkspace = (): ReactElement => {
  const { status, workspace, saveFailed, dispatch } = useWorkspace();
  if (status === "loading") {
    return <LazyFallback label="your plan" className="h-96" />;
  }
  if (workspace === null) {
    return (
      <section className="flex flex-col gap-3">
        <h1 className={PAGE_TITLE}>No plan yet</h1>
        <p className="text-ink-muted">Plans are saved only in this browser.</p>
        <Link href="/" className={`${TEXT_LINK} w-fit`}>
          Create your clean-air plan
        </Link>
      </section>
    );
  }
  return (
    <>
      {saveFailed ? (
        <Alert tone="warning" className="mb-4">
          This browser did not let us save your latest change. It will be lost if you close the tab.
        </Alert>
      ) : null}
      <PlanView workspace={workspace} dispatch={dispatch} />
    </>
  );
};
