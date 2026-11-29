import type { ReactElement } from "react";

import { DataTable, Section } from "@/components/methodology/Section";
import { PURIFIER, WEEKS_PER_YEAR } from "@/lib/constants";
import { EMISSION_FACTORS } from "@/lib/emissionFactors";

const factorRows = Object.values(EMISSION_FACTORS).map((factor) => [
  factor.label,
  String(factor.kgCo2ePerKm),
  factor.localExhaust ? "Yes" : "No",
  factor.source,
]);

/** How swap savings, the tally and the purifier size are worked out. */
export const ImpactMethods = (): ReactElement => (
  <>
    <Section id="emissions" title="Travel swaps and the impact tally">
      <p>
        CO₂e (carbon dioxide equivalent) counts every greenhouse gas as the amount of CO₂ that would
        warm the planet as much. A travel swap is calculated, never guessed: the difference between
        the two modes&apos; factors times the kilometres a week, limited to the trips you told us
        about. A year is {WEEKS_PER_YEAR} weeks. A negative figure means the swap adds emissions,
        and the app says so.
      </p>
      <p>
        Swaps for heating, cooking and other habits carry the AI&apos;s own estimate, labelled
        &quot;AI estimate&quot;, and the tally keeps those separate from the calculated total. The
        petrol-car comparison uses the calculated figure only.
      </p>
      <DataTable
        caption="Emission factors per kilometre travelled: per passenger for shared transport, per vehicle for private vehicles"
        headers={["Mode", "kg CO₂e per km", "Street-level exhaust", "Source"]}
        rows={factorRows}
      />
    </Section>
    <Section id="purifier" title="Purifier size">
      <p>
        A purifier should clean the room&apos;s air about {PURIFIER.targetAirChangesPerHour} times
        an hour, as AHAM (the US appliance makers&apos; association) recommends. The clean-air
        delivery rate (CADR) needed is floor area × ceiling height ×{" "}
        {PURIFIER.targetAirChangesPerHour}, in m³ an hour. Dividing by{" "}
        {PURIFIER.cubicMetresPerHourPerCfm} gives cubic feet per minute (CFM), the unit on most
        boxes. Areas from {PURIFIER.minAreaM2} to {PURIFIER.maxAreaM2} m² and ceilings from{" "}
        {PURIFIER.minCeilingM} to {PURIFIER.maxCeilingM} m are accepted.
      </p>
    </Section>
  </>
);
