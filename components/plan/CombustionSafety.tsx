import type { ReactElement } from "react";

import { Alert } from "@/components/ui/Alert";
import { COOKING_LABELS, HEATING_LABELS, type CookingFuel, type HeatingSource } from "@/lib/labels";
import type { Intake } from "@/lib/schema/intake";

// Fuels burned in the room itself, where a sealed-up winter home lets carbon monoxide build up.
const RISKY_HEATING: ReadonlySet<HeatingSource> = new Set(["coal", "wood", "kerosene"]);
const RISKY_COOKING: ReadonlySet<CookingFuel> = new Set(["biomass", "kerosene"]);

const indoorFires = ({ heating, cookingFuel }: Intake["home"]): string[] => [
  ...(RISKY_HEATING.has(heating) ? [HEATING_LABELS[heating]] : []),
  ...(RISKY_COOKING.has(cookingFuel) ? [COOKING_LABELS[cookingFuel]] : []),
];

/**
 * Fixed carbon-monoxide safety advice for homes that burn fuel indoors, shown whatever the plan
 * says, because sealing windows against smog makes these fires more dangerous.
 */
export const CombustionSafety = ({ home }: { home: Intake["home"] }): ReactElement | null => {
  const fires = indoorFires(home);
  if (fires.length === 0) {
    return null;
  }
  return (
    <Alert tone="warning" title="Carbon monoxide safety" live={false}>
      Your home burns fuel indoors ({fires.join("; ")}). Burning it makes carbon monoxide, which you
      cannot see or smell. Never burn it in a closed room or overnight: keep a window or flue open
      while it burns, put it out before anyone sleeps, and fit a carbon monoxide alarm if you can.
      Headache, dizziness, sickness or sleepiness near the fire are warning signs: get everyone into
      fresh air and seek medical help.
    </Alert>
  );
};
