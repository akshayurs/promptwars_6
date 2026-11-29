import type { ReactElement, ReactNode } from "react";

import { AirStats, Stat } from "@/components/plan/AirStats";
import { AqiBadge } from "@/components/plan/AqiBadge";
import { ForecastStrip } from "@/components/plan/ForecastStrip";
import { Alert } from "@/components/ui/Alert";
import { WindIcon } from "@/components/ui/Icons";
import { CARD_PADDED, EYEBROW, SECTION_HEADING } from "@/components/ui/styles";
import { windowRange, type AirSummary } from "@/lib/air/describe";
import { AQI_CATEGORIES, aqiCategory } from "@/lib/aqi";
import { OPEN_METEO } from "@/lib/constants";
import { clockOf } from "@/lib/localTime";
import type { AirSnapshot } from "@/lib/schema/air";

type AirNowCardProps = {
  air: AirSnapshot;
  summary: AirSummary;
  /** How old the data is, e.g. "Updated 12 min ago". */
  updated: string;
  actions?: ReactNode;
};

const GOOD_MAX = aqiCategory(0).max;
// The top band is open-ended, so it starts one above the highest bounded band.
const HAZARDOUS_FROM =
  AQI_CATEGORIES.reduce(
    (top, band) => (Number.isFinite(band.max) ? Math.max(top, band.max) : top),
    0,
  ) + 1;

/** Live air for the household's place: AQI, pollutants against WHO, stagnation and windows. */
export const AirNowCard = ({ air, summary, updated, actions }: AirNowCardProps): ReactElement => {
  const { current } = air;
  return (
    <section aria-labelledby="air-now-title" className={`${CARD_PADDED} flex flex-col gap-4`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className={EYEBROW}>Air now · {air.place.label}</p>
          <h2 id="air-now-title" className={SECTION_HEADING}>
            US <abbr title="Air Quality Index">AQI</abbr>{" "}
            <span className="text-3xl">{current.usAqi}</span> <AqiBadge usAqi={current.usAqi} />
          </h2>
          <p className="text-sm text-ink-muted">
            The US Air Quality Index runs from 0 to {GOOD_MAX} (good) up to {HAZARDOUS_FROM} and
            above (hazardous). {aqiCategory(current.usAqi).guidance}
          </p>
        </div>
        {actions}
      </div>
      <AirStats current={current} />
      {summary.stagnant ? (
        <Alert tone="warning" title="Stagnant air" live={false}>
          <span className="inline-flex items-center gap-1">
            <WindIcon className="size-4" /> Calm wind and a shallow mixing layer are trapping smog
            near the ground. Ventilate in short bursts only when the air outside is cleaner.
          </span>
        </Alert>
      ) : null}
      {summary.windows ? (
        <dl className="grid gap-3 sm:grid-cols-2">
          <Stat
            label="Cleanest time to be outdoors"
            value={`${windowRange(summary.windows.cleanest)} · about ${String(summary.windows.cleanest.averagePm25)} µg/m³`}
          />
          <Stat
            label="Smokiest time, stay in"
            value={`${windowRange(summary.windows.worst)} · about ${String(summary.windows.worst.averagePm25)} µg/m³`}
          />
        </dl>
      ) : null}
      <ForecastStrip hourly={air.hourly} />
      <p className="text-xs text-ink-muted">
        Source: {OPEN_METEO.attribution}. {updated}. Local time {clockOf(current.time)} (
        {air.timezone}).
      </p>
    </section>
  );
};
