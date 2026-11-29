"use client";

import Link from "next/link";
import type { ReactElement, ReactNode } from "react";

import { AqiBadge } from "@/components/plan/AqiBadge";
import { SummaryActions } from "@/components/summary/SummaryActions";
import { LazyFallback } from "@/components/ui/LazyFallback";
import {
  CARD_PADDED,
  EYEBROW,
  PAGE_TITLE,
  SECTION_HEADING,
  TEXT_LINK,
} from "@/components/ui/styles";
import { useHeadingFocus } from "@/components/useHeadingFocus";
import { useWorkspace } from "@/components/useWorkspace";
import { summarizeAir } from "@/lib/air/describe";
import { swapImpact, tallyCommitments } from "@/lib/impact";
import { GROUP_LABELS } from "@/lib/labels";
import { orderFromNow } from "@/lib/routine";
import type { StoredWorkspace } from "@/lib/schema/workspace";

const Block = ({ title, children }: { title: string; children: ReactNode }): ReactElement => (
  <section className={`${CARD_PADDED} flex flex-col gap-2 break-inside-avoid`}>
    <h2 className={SECTION_HEADING}>{title}</h2>
    {children}
  </section>
);

const impactText = (swap: StoredWorkspace["plan"]["swaps"][number]): string => {
  const impact = swapImpact(swap);
  return impact.kind === "none"
    ? ""
    : ` (${String(impact.kgCo2ePerWeek)} kg CO₂e/week, ${impact.kind})`;
};

const Commitments = ({ workspace }: { workspace: StoredWorkspace }): ReactElement => {
  const { plan } = workspace;
  const committed = new Set(workspace.commitments);
  const tally = tallyCommitments(plan.swaps, committed);
  return (
    <Block title="Our commitments">
      {committed.size === 0 ? (
        <p className="text-ink-muted">No commitments chosen yet.</p>
      ) : (
        <ul className="list-disc pl-5">
          {plan.indoorHacks
            .filter((hack) => committed.has(hack.id))
            .map((hack) => (
              <li key={hack.id}>{hack.title}</li>
            ))}
          {plan.swaps
            .filter((swap) => committed.has(swap.id))
            .map((swap) => (
              <li key={swap.id}>
                {swap.alternative}
                {impactText(swap)}
              </li>
            ))}
        </ul>
      )}
      {tally.totalKgPerYear > 0 ? (
        <p className="font-semibold">
          Together: about {tally.totalKgPerYear} kg CO₂e a year avoided.
        </p>
      ) : null}
    </Block>
  );
};

const SummaryBody = ({ workspace }: { workspace: StoredWorkspace }): ReactElement => {
  const { plan, air } = workspace;
  const windows = summarizeAir(air).windows;
  return (
    <>
      <Block title="Air today">
        <p>
          US AQI {air.current.usAqi} <AqiBadge usAqi={air.current.usAqi} />, PM2.5{" "}
          {air.current.pm25} µg/m³.
          {windows
            ? ` Best time outdoors ${windows.cleanest.start}–${windows.cleanest.end}; stay in ${windows.worst.start}–${windows.worst.end}.`
            : ""}
        </p>
      </Block>
      <Block title="Next 24 hours">
        <ol className="flex flex-col gap-1">
          {orderFromNow(plan.routine, air.current.time).map(({ item, tomorrow }) => (
            <li key={item.id}>
              <time className="font-semibold tabular-nums">{item.time}</time>
              {tomorrow ? " (tomorrow)" : ""} {item.title}: {item.action}
            </li>
          ))}
        </ol>
      </Block>
      <Commitments workspace={workspace} />
      {plan.health.length > 0 ? (
        <Block title="Health watch">
          <ul className="list-disc pl-5">
            {plan.health.map((note) => (
              <li key={note.id}>
                {GROUP_LABELS[note.group]}: watch for {note.warningSigns.join("; ")}
              </li>
            ))}
          </ul>
        </Block>
      ) : null}
    </>
  );
};

/** Fridge-door view of the plan with print, export and clear. */
export const PlanSummary = (): ReactElement => {
  const { status, workspace, dispatch } = useWorkspace();
  const headingRef = useHeadingFocus();
  if (status === "loading") {
    return <LazyFallback label="your summary" className="h-96" />;
  }
  return (
    <div className="flex flex-col gap-4">
      <p className={EYEBROW}>{workspace === null ? "Summary" : workspace.intake.place.label}</p>
      <h1 ref={headingRef} tabIndex={-1} className={PAGE_TITLE}>
        Clean-air plan summary
      </h1>
      {workspace === null ? (
        <Link href="/" className={`${TEXT_LINK} w-fit`}>
          Create your clean-air plan
        </Link>
      ) : (
        <>
          <SummaryActions workspace={workspace} dispatch={dispatch} />
          <SummaryBody workspace={workspace} />
        </>
      )}
    </div>
  );
};
