import Link from "next/link";
import { memo, useId, type ReactElement } from "react";

import { LeafIcon } from "@/components/ui/Icons";
import { CARD_PADDED, SECTION_HEADING, TEXT_LINK } from "@/components/ui/styles";
import { co2eChange, tallyCommitments, type CommitmentTally } from "@/lib/impact";
import type { Plan } from "@/lib/schema/plan";

type ImpactTallyProps = { plan: Plan; committed: ReadonlySet<string> };

const carComparison = ({ calculatedKgPerYear, petrolCarKmPerYear }: CommitmentTally): string => {
  if (calculatedKgPerYear === 0) {
    return ".";
  }
  const km = String(petrolCarKmPerYear);
  return calculatedKgPerYear < 0
    ? `, adding as much as ${km} km in a petrol car.`
    : `, the same as ${km} km in a petrol car.`;
};

/**
 * What the committed swaps and fixes add up to: the calculated CO₂e change first, the AI-estimated
 * part on its own line, never blended into one figure.
 */
export const TallyLines = ({ plan, committed }: ImpactTallyProps): ReactElement => {
  const tally = tallyCommitments(plan.swaps, committed);
  const hacks = plan.indoorHacks.filter((hack) => committed.has(hack.id)).length;
  const calculated = co2eChange(tally.calculatedKgPerYear);
  const estimated = co2eChange(tally.estimatedKgPerYear);
  return (
    <>
      <p className="text-2xl font-semibold">
        {calculated.amount} kg CO₂e a year {calculated.verb}
      </p>
      <p className="text-sm">
        Calculated from published emission factors for your committed travel swaps
        {carComparison(tally)}
      </p>
      {tally.estimatedKgPerYear === 0 ? null : (
        <p className="text-sm">
          Plus about {estimated.amount} kg a year {estimated.verb} by home changes, estimated by AI.
        </p>
      )}
      <p className="text-sm text-ink-muted">
        {hacks === 1 ? "1 indoor fix" : `${String(hacks)} indoor fixes`} chosen to cut what your
        family breathes.
      </p>
    </>
  );
};

/** Running total of what the household's chosen swaps and fixes add up to. */
export const ImpactTally = memo(function ImpactTally({
  plan,
  committed,
}: ImpactTallyProps): ReactElement {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={`${CARD_PADDED} flex flex-col gap-2`}>
      <h2 id={titleId} className={`${SECTION_HEADING} flex items-center gap-2`}>
        <LeafIcon className="size-5 text-brand" /> Your impact
      </h2>
      <div role="status" aria-live="polite" className="flex flex-col gap-1">
        {committed.size === 0 ? (
          <p className="text-ink-muted">
            Tick the swaps and indoor fixes you will do to see what they add up to.
          </p>
        ) : (
          <TallyLines plan={plan} committed={committed} />
        )}
      </div>
      <p className="text-xs text-ink-muted">
        CO₂e (carbon dioxide equivalent) counts all greenhouse gases as the CO₂ that would warm the
        planet as much.
      </p>
      <Link href="/methodology#emissions" className={`${TEXT_LINK} min-h-11 w-fit content-center`}>
        How we calculate
      </Link>
    </section>
  );
});
