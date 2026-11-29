import type { ReactElement, ReactNode } from "react";

import { AqiBadge } from "@/components/plan/AqiBadge";
import { ForecastStrip } from "@/components/plan/ForecastStrip";
import { Alert } from "@/components/ui/Alert";
import { WindIcon } from "@/components/ui/Icons";
import { CARD_PADDED, EYEBROW, SECTION_HEADING } from "@/components/ui/styles";
import { aqiCategory } from "@/lib/aqi";
import { clockOf, POLLUTANT_LABELS, summarizeAir } from "@/lib/air/describe";
import { OPEN_METEO, WHO_GUIDELINES } from "@/lib/constants";
import type { AirSnapshot } from "@/lib/schema/air";

type AirNowCardProps = { air: AirSnapshot; actions?: ReactNode };

const orDash = (value: number | null, unit: string): string =>
  value === null ? "–" : `${String(value)} ${unit}`;

const Stat = ({ label, value }: { label: string; value: string }): ReactElement => (
  <div className="flex flex-col gap-0.5">
    <dt className="text-xs text-ink-muted">{label}</dt>
    <dd className="font-semibold">{value}</dd>
  </div>
);

/** Live air for the household's place: AQI, PM2.5 against WHO, stagnation and outdoor windows. */
export const AirNowCard = ({ air, actions }: AirNowCardProps): ReactElement => {
  const { current } = air;
  const summary = summarizeAir(air);
  return (
    <section aria-labelledby="air-now-title" className={`${CARD_PADDED} flex flex-col gap-4`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className={EYEBROW}>Air now · {air.place.label}</p>
          <h2 id="air-now-title" className={SECTION_HEADING}>
            US AQI <span className="text-3xl">{current.usAqi}</span>{" "}
            <AqiBadge usAqi={current.usAqi} />
          </h2>
          <p className="text-sm text-ink-muted">{aqiCategory(current.usAqi).guidance}</p>
        </div>
        {actions}
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat
          label="PM2.5"
          value={`${String(current.pm25)} µg/m³ (${String(summary.pm25Multiple)}× WHO ${String(WHO_GUIDELINES.pm25)})`}
        />
        <Stat label="Furthest above WHO" value={POLLUTANT_LABELS[summary.dominant]} />
        <Stat label="Wind" value={orDash(current.windKmh, "km/h")} />
        <Stat label="Temperature" value={orDash(current.temperatureC, "°C")} />
      </dl>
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
            value={`${summary.windows.cleanest.start}–${summary.windows.cleanest.end} · about ${String(summary.windows.cleanest.averagePm25)} µg/m³`}
          />
          <Stat
            label="Smokiest time, stay in"
            value={`${summary.windows.worst.start}–${summary.windows.worst.end} · about ${String(summary.windows.worst.averagePm25)} µg/m³`}
          />
        </dl>
      ) : null}
      <ForecastStrip hourly={air.hourly} />
      <p className="text-xs text-ink-muted">
        Source: {OPEN_METEO.attribution}. Local time {clockOf(current.time)} ({air.timezone}).
      </p>
    </section>
  );
};
