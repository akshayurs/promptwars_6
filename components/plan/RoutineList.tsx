import { useMemo, type ReactElement } from "react";

import { badgeClass } from "@/components/ui/styles";
import type { ROUTINE_SETTINGS } from "@/lib/constants";
import { orderFromNow, routineExposure, type ExerciseTime, type Exposure } from "@/lib/routine";
import type { HourlyAir } from "@/lib/schema/air";
import type { RoutineItem } from "@/lib/schema/plan";

type Setting = (typeof ROUTINE_SETTINGS)[number];

const SETTING_LABELS: Record<Setting, string> = {
  indoor: "Indoors",
  outdoor: "Outdoors",
  commute: "On the move",
};

const comparison = ({ pm25, reference, lessPercent }: Exposure): string => {
  const against = `${reference.label} (${String(reference.pm25)} µg/m³)`;
  if (lessPercent > 0) {
    return `${String(lessPercent)}% less than ${against}`;
  }
  return pm25 > reference.pm25
    ? `dirtier than ${against}; keep it short or move it`
    : `about the same as ${against}`;
};

const ExposureNote = ({ exposure }: { exposure: Exposure }): ReactElement => (
  <p className="text-sm font-medium text-brand">
    Forecast PM2.5 then: {exposure.pm25} µg/m³, {comparison(exposure)}.
  </p>
);

type RoutineListProps = {
  routine: readonly RoutineItem[];
  hourly: readonly HourlyAir[];
  /** Local YYYY-MM-DDTHH:MM at the place, so the list starts at the current hour. */
  localNow: string;
  exerciseTime: ExerciseTime;
};

/** The time-blocked day plan, with forecast exposure for every outdoor or commute block. */
export const RoutineList = ({
  routine,
  hourly,
  localNow,
  exerciseTime,
}: RoutineListProps): ReactElement => {
  const scheduled = useMemo(
    () =>
      orderFromNow(routine, localNow).map(({ item, tomorrow }) => ({
        item,
        tomorrow,
        exposure: routineExposure(item, { hourly, exerciseTime }),
      })),
    [routine, localNow, hourly, exerciseTime],
  );
  return (
    <ol className="flex flex-col gap-3">
      {scheduled.map(({ item, tomorrow, exposure }) => (
        <li key={item.id} className="flex flex-col gap-1.5 rounded-xl border border-line p-4">
          <h3 className="font-semibold">
            <time className="tabular-nums">{item.time}</time> {item.title}
          </h3>
          <p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            {tomorrow ? "Tomorrow · " : ""}
            {item.durationMinutes} min
            <span className={badgeClass(item.setting === "indoor" ? "success" : "warning")}>
              {SETTING_LABELS[item.setting]}
            </span>
          </p>
          <p>{item.action}</p>
          <p className="text-sm text-ink-muted">
            <span className="font-medium text-ink">Why: </span>
            {item.why}
          </p>
          {exposure === null ? null : <ExposureNote exposure={exposure} />}
        </li>
      ))}
    </ol>
  );
};
