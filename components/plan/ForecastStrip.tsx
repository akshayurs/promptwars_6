import type { ReactElement } from "react";

import { clockOf } from "@/lib/air/describe";
import { PERCENT, WHO_GUIDELINES } from "@/lib/constants";
import type { HourlyAir } from "@/lib/schema/air";

const BAR_WIDTH = 10;
const BAR_GAP = 2;
const MIN_BAR = 3;
/** Above this many times the WHO guideline an hour is drawn as heavy smog. */
const HEAVY_MULTIPLE = 4;

const barTone = (pm25: number): string => {
  if (pm25 <= WHO_GUIDELINES.pm25) {
    return "fill-success/80";
  }
  return pm25 > WHO_GUIDELINES.pm25 * HEAVY_MULTIPLE ? "fill-danger/70" : "fill-warning/70";
};

// Bar heights use SVG attributes, not inline styles, which the nonce CSP would block.
const barHeight = (pm25: number, peak: number): number =>
  Math.max(MIN_BAR, Math.round((pm25 / peak) * PERCENT));

const ForecastTable = ({ hourly }: { hourly: readonly HourlyAir[] }): ReactElement => (
  <details className="text-sm">
    <summary className="min-h-11 cursor-pointer content-center font-medium text-brand">
      Hourly PM2.5 forecast table
    </summary>
    <table className="mt-2 w-full text-left">
      <caption className="sr-only">Forecast PM2.5 by hour, local time</caption>
      <thead>
        <tr>
          <th scope="col">Local time</th>
          <th scope="col">PM2.5 (µg/m³)</th>
        </tr>
      </thead>
      <tbody>
        {hourly.map((point) => (
          <tr key={point.time} className="border-t border-line">
            <td>{clockOf(point.time)}</td>
            <td>{point.pm25}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </details>
);

/** Next 24 hours of PM2.5 as bars, with the same numbers in an expandable table. */
export const ForecastStrip = ({
  hourly,
}: {
  hourly: readonly HourlyAir[];
}): ReactElement | null => {
  const first = hourly[0];
  const last = hourly.at(-1);
  if (first === undefined || last === undefined) {
    return null;
  }
  const peak = Math.max(...hourly.map((point) => point.pm25), WHO_GUIDELINES.pm25);
  return (
    <div className="flex flex-col gap-2">
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox={`0 0 ${String(hourly.length * BAR_WIDTH)} ${String(PERCENT)}`}
        preserveAspectRatio="none"
        className="h-20 w-full"
      >
        {hourly.map((point, index) => {
          const height = barHeight(point.pm25, peak);
          return (
            <rect
              key={point.time}
              x={index * BAR_WIDTH}
              y={PERCENT - height}
              width={BAR_WIDTH - BAR_GAP}
              height={height}
              rx={1.5}
              className={barTone(point.pm25)}
            />
          );
        })}
      </svg>
      <div aria-hidden="true" className="flex justify-between text-xs text-ink-muted">
        <span>{clockOf(first.time)}</span>
        <span>{clockOf(last.time)}</span>
      </div>
      <ForecastTable hourly={hourly} />
    </div>
  );
};
