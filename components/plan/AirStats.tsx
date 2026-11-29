import type { ReactElement } from "react";

import { guidelineMultiple, POLLUTANT_LABELS, type Pollutant } from "@/lib/air/describe";
import { WHO_GUIDELINES } from "@/lib/constants";
import type { CurrentAir } from "@/lib/schema/air";

const NOT_AVAILABLE = "Not available";

const measured = (value: number | null, unit: string): string =>
  value === null ? NOT_AVAILABLE : `${String(value)} ${unit}`;

export const Stat = ({ label, value }: { label: string; value: string }): ReactElement => (
  <div className="flex flex-col gap-0.5">
    <dt className="text-xs text-ink-muted">{label}</dt>
    <dd className="font-semibold">{value}</dd>
  </div>
);

const SHOWN: readonly Pollutant[] = ["pm25", "pm10", "no2", "o3", "co"];

const pollutantValue = (current: CurrentAir, pollutant: Pollutant): string =>
  `${String(current[pollutant])} µg/m³, ${String(guidelineMultiple(current[pollutant], pollutant))}× WHO (${String(WHO_GUIDELINES[pollutant])})`;

/** Each pollutant against its WHO guideline, plus the weather that traps or clears smog. */
export const AirStats = ({ current }: { current: CurrentAir }): ReactElement => (
  <div className="flex flex-col gap-2">
    <dl className="grid grid-cols-1 gap-3 min-[30rem]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
      {SHOWN.map((pollutant) => (
        <Stat
          key={pollutant}
          label={POLLUTANT_LABELS[pollutant]}
          value={pollutantValue(current, pollutant)}
        />
      ))}
    </dl>
    <p className="text-xs text-ink-muted">
      Compares this hour&apos;s level with the WHO 24-hour guideline (8-hour for ozone), so treat
      the multiple as a guide.
    </p>
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Stat label="Wind" value={measured(current.windKmh, "km/h")} />
      <Stat label="Temperature" value={measured(current.temperatureC, "°C")} />
      <Stat label="Humidity" value={measured(current.humidity, "%")} />
      <Stat
        label="Mixing layer (how high smog can spread)"
        value={measured(current.boundaryLayerM, "m")}
      />
    </dl>
  </div>
);
