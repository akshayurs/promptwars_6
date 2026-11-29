import type { ReactElement } from "react";

import { ChevronDownIcon } from "@/components/ui/Icons";
import { guidelineMultiple } from "@/lib/air/describe";
import { PERCENT, WHO_GUIDELINES } from "@/lib/constants";
import { clockOf } from "@/lib/localTime";
import type { HourlyAir } from "@/lib/schema/air";

// Chart geometry and the heavy-smog cut-off are drawing choices for this chart only.
const BAR_WIDTH = 10;
const BAR_GAP = 2;
const MIN_BAR = 3;
/** Above this many times the WHO guideline an hour is drawn as heavy smog. */
const HEAVY_MULTIPLE = 4;

const TONES = {
  within: "fill-success/80",
  above: "fill-warning/70",
  heavy: "fill-danger/70",
} as const;

const toneOf = (pm25: number): keyof typeof TONES => {
  if (pm25 <= WHO_GUIDELINES.pm25) {
    return "within";
  }
  return pm25 > WHO_GUIDELINES.pm25 * HEAVY_MULTIPLE ? "heavy" : "above";
};

const LEGEND: ReadonlyArray<{ tone: keyof typeof TONES; text: string }> = [
  { tone: "within", text: `Within the WHO guideline (${String(WHO_GUIDELINES.pm25)} µg/m³)` },
  { tone: "above", text: "Above the guideline" },
  { tone: "heavy", text: `Over ${String(HEAVY_MULTIPLE)}× the guideline` },
];

// Bar heights use SVG attributes, not inline styles, which the nonce CSP would block.
const barHeight = (pm25: number, peak: number): number =>
  Math.max(MIN_BAR, Math.round((pm25 / peak) * PERCENT));

const Legend = (): ReactElement => (
  <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
    {LEGEND.map(({ tone, text }) => (
      <li key={tone} className="flex items-center gap-1.5">
        <svg aria-hidden="true" focusable="false" viewBox="0 0 10 10" className="size-3">
          <rect width="10" height="10" rx="2" className={TONES[tone]} />
        </svg>
        {text}
      </li>
    ))}
    <li className="flex items-center gap-1.5">
      <span aria-hidden="true" className="w-4 border-t-2 border-dashed border-ink" />
      Dashed line: WHO guideline
    </li>
  </ul>
);

const ForecastTable = ({ hourly }: { hourly: readonly HourlyAir[] }): ReactElement => (
  <details className="group text-sm">
    <summary className="flex min-h-11 cursor-pointer items-center gap-1.5 font-medium text-brand">
      <ChevronDownIcon className="size-4 transition-transform group-open:rotate-180" />
      Hourly PM2.5 forecast table
    </summary>
    <table className="mt-2 w-full text-left">
      <caption className="sr-only">Forecast PM2.5 by hour, local time</caption>
      <thead>
        <tr>
          <th scope="col">Local time</th>
          <th scope="col">PM2.5 (µg/m³)</th>
          <th scope="col">Times the WHO guideline</th>
        </tr>
      </thead>
      <tbody>
        {hourly.map((point) => (
          <tr key={point.time} className="border-t border-line">
            <td>{clockOf(point.time)}</td>
            <td>{point.pm25}</td>
            <td>{guidelineMultiple(point.pm25, "pm25")}×</td>
          </tr>
        ))}
      </tbody>
    </table>
  </details>
);

/** Next 24 hours of PM2.5 as bars against the WHO line, with the same numbers in a table. */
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
  const guidelineY = PERCENT - barHeight(WHO_GUIDELINES.pm25, peak);
  const width = hourly.length * BAR_WIDTH;
  return (
    <div className="flex flex-col gap-2">
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox={`0 0 ${String(width)} ${String(PERCENT)}`}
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
              className={TONES[toneOf(point.pm25)]}
            />
          );
        })}
        <line
          x1={0}
          x2={width}
          y1={guidelineY}
          y2={guidelineY}
          strokeDasharray="4 3"
          vectorEffect="non-scaling-stroke"
          className="stroke-ink"
        />
      </svg>
      <div aria-hidden="true" className="flex justify-between text-xs text-ink-muted">
        <span>{clockOf(first.time)}</span>
        <span>{clockOf(last.time)}</span>
      </div>
      <Legend />
      <ForecastTable hourly={hourly} />
    </div>
  );
};
