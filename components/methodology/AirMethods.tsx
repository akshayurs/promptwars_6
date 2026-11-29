import type { ReactElement } from "react";

import { DataTable, Section } from "@/components/methodology/Section";
import { POLLUTANT_LABELS, type Pollutant } from "@/lib/air/describe";
import { AQI_CATEGORIES } from "@/lib/aqi";
import { EXERCISE_HOURS, FORECAST, STAGNATION, WHO_GUIDELINES } from "@/lib/constants";
import { EXERCISE_SLOT_NAMES } from "@/lib/labels";

const bandRange = (from: number, max: number): string =>
  Number.isFinite(max) ? `${String(from)}–${String(max)}` : `${String(from)} and above`;

// Each band starts one above the previous band's upper bound.
const aqiRows = AQI_CATEGORIES.reduce<{ from: number; rows: string[][] }>(
  ({ from, rows }, band) => ({
    from: band.max + 1,
    rows: [...rows, [bandRange(from, band.max), band.label, band.guidance]],
  }),
  { from: 0, rows: [] },
).rows;

const whoRows = (Object.keys(WHO_GUIDELINES) as Pollutant[]).map((pollutant) => [
  POLLUTANT_LABELS[pollutant],
  `${String(WHO_GUIDELINES[pollutant])} µg/m³`,
]);

const slotRows = (Object.keys(EXERCISE_HOURS) as Array<keyof typeof EXERCISE_HOURS>).map((slot) => {
  const [start, end] = EXERCISE_HOURS[slot];
  return [EXERCISE_SLOT_NAMES[slot], `${String(start)}:00 to ${String(end)}:00`];
});

/** How the air card and the routine's exposure notes are worked out. */
export const AirMethods = (): ReactElement => (
  <>
    <Section id="aqi" title="Air Quality Index bands">
      <p>
        The headline number is the US Air Quality Index (AQI) from Open-Meteo&apos;s CAMS forecast.
        Each band comes with the US EPA&apos;s advice.
      </p>
      <DataTable caption="US AQI bands" headers={["AQI", "Band", "Advice"]} rows={aqiRows} />
    </Section>
    <Section id="who" title="WHO guideline multiples">
      <p>
        Each pollutant is divided by its World Health Organization 2021 guideline, so 3× means three
        times the level WHO considers safe. The air card compares the current hour with the 24-hour
        guideline (8-hour for ozone), which makes the multiple a guide rather than a measured daily
        average.
      </p>
      <DataTable
        caption="WHO 2021 guidelines"
        headers={["Pollutant", "Guideline"]}
        rows={whoRows}
      />
    </Section>
    <Section id="stagnation" title="Stagnant air">
      <p>
        Air is called stagnant when the wind is {STAGNATION.maxWindKmh} km/h or calmer and the
        mixing layer (the height smog can spread up to) is {STAGNATION.maxBoundaryLayerM} m or
        lower, or unknown. That is the winter inversion that traps smoke near the ground.
      </p>
    </Section>
    <Section id="exposure" title="Exposure comparisons">
      <p>
        Cleanest and smokiest times are {FORECAST.windowHours}-hour windows between{" "}
        {FORECAST.firstActiveHour}:00 and {FORECAST.lastActiveHour}:00 local time, averaged from the
        hourly PM2.5 forecast. For each outdoor or commute item in the routine the app looks up the
        forecast PM2.5 for its hour and compares it with the average over your usual outdoor time,
        or with the day&apos;s smokiest daytime hour if you have none.
      </p>
      <DataTable
        caption="Usual outdoor times"
        headers={["Choice", "Local hours"]}
        rows={slotRows}
      />
    </Section>
  </>
);
