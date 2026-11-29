import type { ReactElement, ReactNode } from "react";

import { AqiBadge } from "@/components/plan/AqiBadge";
import { TallyLines } from "@/components/plan/ImpactTally";
import { CARD_PADDED, SECTION_HEADING } from "@/components/ui/styles";
import { summarizeAir } from "@/lib/air/describe";
import { swapImpact } from "@/lib/impact";
import { GROUP_LABELS, windowWhen } from "@/lib/labels";
import { orderFromNow } from "@/lib/routine";
import type { Swap } from "@/lib/schema/plan";
import type { StoredWorkspace } from "@/lib/schema/workspace";

const Block = ({ title, children }: { title: string; children: ReactNode }): ReactElement => (
  <section className={`${CARD_PADDED} flex flex-col gap-2 break-inside-avoid`}>
    <h2 className={SECTION_HEADING}>{title}</h2>
    {children}
  </section>
);

const KIND_LABELS = { calculated: "calculated", estimated: "AI estimate" } as const;

const impactText = (swap: Swap): string => {
  const impact = swapImpact(swap);
  return impact.kind === "none"
    ? ""
    : ` (${String(impact.kgCo2ePerWeek)} kg CO₂e/week, ${KIND_LABELS[impact.kind]})`;
};

const Commitments = ({ workspace }: { workspace: StoredWorkspace }): ReactElement => {
  const { plan } = workspace;
  const committed = new Set(workspace.commitments);
  if (committed.size === 0) {
    return (
      <Block title="Our commitments">
        <p className="text-ink-muted">No commitments chosen yet.</p>
      </Block>
    );
  }
  return (
    <Block title="Our commitments">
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
      <TallyLines plan={plan} committed={committed} />
    </Block>
  );
};

const AirToday = ({ air }: Pick<StoredWorkspace, "air">): ReactElement => {
  const { windows } = summarizeAir(air);
  return (
    <Block title="Air today">
      <p>
        US AQI {air.current.usAqi} <AqiBadge usAqi={air.current.usAqi} />, PM2.5 {air.current.pm25}{" "}
        µg/m³.
        {windows
          ? ` Best time outdoors ${windowWhen(windows.cleanest, air.current.time)}; stay in ${windowWhen(windows.worst, air.current.time)}.`
          : ""}
      </p>
    </Block>
  );
};

/** The printable plan: air, the next 24 hours, commitments, health watch and community actions. */
export const SummaryBody = ({ workspace }: { workspace: StoredWorkspace }): ReactElement => {
  const { plan, air } = workspace;
  return (
    <>
      <AirToday air={air} />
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
      <Block title="With neighbours">
        <ul className="list-disc pl-5">
          {plan.community.map((action) => (
            <li key={action.id}>
              <span className="font-medium">{action.title}:</span> {action.how}
            </li>
          ))}
        </ul>
      </Block>
    </>
  );
};
