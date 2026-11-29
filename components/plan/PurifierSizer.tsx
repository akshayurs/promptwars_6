"use client";

import { useEffect, useId, useState, type ReactElement } from "react";

import { NumberField } from "@/components/intake/NumberField";
import { SECTION_HEADING } from "@/components/ui/styles";
import { PURIFIER } from "@/lib/constants";
import { purifierSizing } from "@/lib/purifier";

// UI-only choices kept beside their only use: a typical bedroom to start from, and how long typing
// must pause before the result is announced, so screen readers hear one sentence, not every key.
const DEFAULT_AREA_M2 = "12";
const ANNOUNCE_AFTER_MS = 600;

export type PurifierSizerProps = { rooms: number; purifiers: number; pm25: number };

const useSettled = (text: string): string => {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSettled(text);
    }, ANNOUNCE_AFTER_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [text]);
  return settled;
};

const rangeError = (value: string, [min, max]: readonly [number, number], unit: string) => {
  const number = Number(value);
  return value.trim() !== "" && number >= min && number <= max
    ? undefined
    : `Enter a number from ${String(min)} to ${String(max)} ${unit}`;
};

const plural = (count: number, word: string): string =>
  `${String(count)} ${word}${count === 1 ? "" : "s"}`;

const coverage = (uncovered: number): string => {
  if (uncovered === 0) {
    return "every room can have one";
  }
  return uncovered === 1 ? "1 room still needs one" : `${String(uncovered)} rooms still need one`;
};

const householdNote = ({ rooms, purifiers, pm25 }: PurifierSizerProps): string =>
  `Outdoor PM2.5 is ${String(pm25)} µg/m³ now. Your home has ${plural(rooms, "room")} and ${plural(purifiers, "purifier")}, so ${coverage(Math.max(0, rooms - purifiers))}. Start with the bedroom where people sleep longest.`;

/** Clean-air delivery rate a purifier needs for one room, from its floor area and ceiling. */
export const PurifierSizer = (props: PurifierSizerProps): ReactElement => {
  const id = useId();
  const [area, setArea] = useState(DEFAULT_AREA_M2);
  const [ceiling, setCeiling] = useState(String(PURIFIER.defaultCeilingM));
  const areaError = rangeError(area, [PURIFIER.minAreaM2, PURIFIER.maxAreaM2], "m²");
  const ceilingError = rangeError(ceiling, [PURIFIER.minCeilingM, PURIFIER.maxCeilingM], "m");
  const sizing =
    areaError === undefined && ceilingError === undefined
      ? purifierSizing(Number(area), Number(ceiling))
      : null;
  const problems = [
    areaError === undefined ? "" : `Floor area: ${areaError}.`,
    ceilingError === undefined ? "" : `Ceiling height: ${ceilingError}.`,
  ].filter(Boolean);
  const result = useSettled(
    sizing === null
      ? `${problems.join(" ")} Then the purifier you need appears here.`
      : `Look for a clean-air delivery rate (CADR, the clean air a purifier delivers) for smoke of at least ${String(sizing.cadrM3PerHour)} m³ an hour (${String(sizing.cadrCfm)} CFM, cubic feet per minute). That gives about ${String(PURIFIER.targetAirChangesPerHour)} complete air changes an hour for this ${String(sizing.roomVolumeM3)} m³ room, as AHAM, the US appliance makers' association, recommends.`,
  );
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="flex flex-col gap-3 rounded-xl border border-line p-4"
    >
      <h3 id={`${id}-title`} className={SECTION_HEADING}>
        Size a purifier for a bedroom
      </h3>
      <p className="text-sm text-ink-muted">{householdNote(props)}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <NumberField
          id={`${id}-area`}
          label="Floor area (m²)"
          decimals
          value={area}
          onChange={setArea}
          {...(areaError === undefined ? {} : { error: areaError })}
        />
        <NumberField
          id={`${id}-ceiling`}
          label="Ceiling height (m)"
          decimals
          value={ceiling}
          onChange={setCeiling}
          {...(ceilingError === undefined ? {} : { error: ceilingError })}
        />
      </div>
      <p role="status" aria-live="polite" className="text-sm">
        {result}
      </p>
    </section>
  );
};
