import type { ReactElement } from "react";

import { badgeClass } from "@/components/ui/styles";
import type { ROUTINE_SETTINGS } from "@/lib/constants";
import { orderFromNow, routineExposure, type Exposure } from "@/lib/routine";
import type { HourlyAir } from "@/lib/schema/air";
import type { RoutineItem } from "@/lib/schema/plan";

type Setting = (typeof ROUTINE_SETTINGS)[number];

const SETTING_LABELS: Record<Setting, string> = {
  indoor: "Indoors",
  outdoor: "Outdoors",
  commute: "On the move",
};

const ExposureNote = ({ exposure }: { exposure: Exposure }): ReactElement => (
  <p className="text-sm font-medium text-brand">
    Forecast PM2.5 then: {exposure.pm25} µg/m³
    {exposure.lessThanPeakPercent > 0
      ? ` — ${String(exposure.lessThanPeakPercent)}% less than the day's peak of ${String(exposure.peakPm25)}`
      : " — close to the day's peak; keep it short or move it"}
  </p>
);

type RoutineListProps = {
  routine: readonly RoutineItem[];
  hourly: readonly HourlyAir[];
  /** Local YYYY-MM-DDTHH:MM at the place, so the list starts at the current hour. */
  localNow: string;
};

/** The time-blocked day plan, with forecast exposure for every outdoor or commute block. */
export const RoutineList = ({ routine, hourly, localNow }: RoutineListProps): ReactElement => (
  <ol className="flex flex-col gap-3">
    {orderFromNow(routine, localNow).map(({ item, tomorrow }) => {
      const exposure = routineExposure(item, hourly);
      return (
        <li
          key={item.id}
          className="grid gap-1 rounded-xl border border-line p-4 sm:grid-cols-[5rem_1fr]"
        >
          <p className="font-semibold tabular-nums">
            <time>{item.time}</time>
            <span className="block text-xs font-normal text-ink-muted">
              {tomorrow ? "Tomorrow · " : ""}
              {item.durationMinutes} min
            </span>
          </p>
          <div className="flex min-w-0 flex-col gap-1.5">
            <h3 className="flex flex-wrap items-center gap-2 font-semibold">
              {item.title}
              <span className={badgeClass(item.setting === "indoor" ? "success" : "warning")}>
                {SETTING_LABELS[item.setting]}
              </span>
            </h3>
            <p>{item.action}</p>
            <p className="text-sm text-ink-muted">
              <span className="font-medium text-ink">Why: </span>
              {item.why}
            </p>
            {exposure === null ? null : <ExposureNote exposure={exposure} />}
          </div>
        </li>
      );
    })}
  </ol>
);
