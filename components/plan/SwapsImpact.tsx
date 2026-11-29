import type { ReactElement } from "react";

import { CommitToggle } from "@/components/plan/CommitToggle";
import { ArrowRightIcon } from "@/components/ui/Icons";
import { badgeClass } from "@/components/ui/styles";
import { WEEKS_PER_YEAR } from "@/lib/constants";
import { co2eChange, swapImpact, type SwapImpact } from "@/lib/impact";
import type { Swap } from "@/lib/schema/plan";

type SwapsImpactProps = {
  swaps: readonly Swap[];
  committed: ReadonlySet<string>;
  onToggle: (id: string) => void;
};

const ImpactLine = ({ impact }: { impact: SwapImpact }): ReactElement | null => {
  if (impact.kind === "none") {
    return null;
  }
  const weekly = co2eChange(impact.kgCo2ePerWeek);
  const yearly = Math.round(weekly.amount * WEEKS_PER_YEAR);
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-surface-muted p-3 text-sm">
      <p className="flex flex-wrap items-center gap-2 font-semibold">
        <span className={badgeClass(impact.kind === "calculated" ? "success" : "warning")}>
          {impact.kind === "calculated" ? "Calculated" : "AI estimate"}
        </span>
        {`${String(weekly.amount)} kg CO₂e a week ${weekly.verb} (${String(yearly)} kg a year)`}
      </p>
      <p className="text-ink-muted">{impact.basis}</p>
      {impact.kind === "calculated" && impact.removesLocalExhaust ? (
        <p>Also takes your exhaust (particles and NO₂) off the streets you travel.</p>
      ) : null}
    </div>
  );
};

/** Sustainable alternatives with their emissions and exposure effect spelled out. */
export const SwapsImpact = ({ swaps, committed, onToggle }: SwapsImpactProps): ReactElement => (
  <ul className="flex flex-col gap-3">
    {swaps.map((swap) => (
      <li key={swap.id} className="flex flex-col gap-2 rounded-xl border border-line p-4">
        <h3 className="flex flex-wrap items-center gap-2 font-semibold">
          <span className="sr-only">Swap </span>
          <span className="text-ink-muted line-through decoration-1">{swap.current}</span>
          <ArrowRightIcon className="size-4 text-ink-muted" />
          <span className="sr-only"> for </span>
          {swap.alternative}
        </h3>
        <p>{swap.why}</p>
        <p className="text-sm">
          <span className="font-medium">Air you breathe: </span>
          {swap.exposureEffect}
        </p>
        <ImpactLine impact={swapImpact(swap)} />
        <CommitToggle
          id={swap.id}
          label="I'll make this swap"
          itemName={swap.alternative}
          checked={committed.has(swap.id)}
          onToggle={onToggle}
        />
      </li>
    ))}
  </ul>
);
