import type { ReactElement } from "react";

import { LeafIcon } from "@/components/ui/Icons";
import { CARD_PADDED, SECTION_HEADING } from "@/components/ui/styles";
import { tallyCommitments } from "@/lib/impact";
import type { Plan } from "@/lib/schema/plan";

type ImpactTallyProps = { plan: Plan; committed: ReadonlySet<string> };

/** Running total of what the household's chosen swaps and fixes add up to. */
export const ImpactTally = ({ plan, committed }: ImpactTallyProps): ReactElement => {
  const tally = tallyCommitments(plan.swaps, committed);
  const hacks = plan.indoorHacks.filter((hack) => committed.has(hack.id)).length;
  return (
    <section aria-labelledby="tally-title" className={`${CARD_PADDED} flex flex-col gap-2`}>
      <h2 id="tally-title" className={`${SECTION_HEADING} flex items-center gap-2`}>
        <LeafIcon className="size-5 text-brand" /> Your impact
      </h2>
      <div role="status" aria-live="polite" className="flex flex-col gap-1">
        {tally.committedCount === 0 ? (
          <p className="text-ink-muted">
            Tick the swaps and indoor fixes you will do to see what they add up to.
          </p>
        ) : (
          <>
            <p className="text-2xl font-semibold">{tally.totalKgPerYear} kg CO₂e a year avoided</p>
            <p className="text-sm">
              {tally.calculatedKgPerWeek} kg a week calculated from published emission factors
              {tally.estimatedKgPerWeek > 0
                ? `, plus ${String(tally.estimatedKgPerWeek)} kg a week estimated by AI`
                : ""}
              .
            </p>
            <p className="text-sm text-ink-muted">
              About the same as not driving a petrol car for {tally.petrolCarKmAvoidedPerYear} km.{" "}
              {hacks} indoor fix
              {hacks === 1 ? "" : "es"} chosen to cut what your family breathes.
            </p>
          </>
        )}
      </div>
    </section>
  );
};
