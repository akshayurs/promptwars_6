"use client";

import { useState, type ReactElement } from "react";

import { NumberField } from "@/components/intake/NumberField";
import { SECTION_HEADING } from "@/components/ui/styles";
import { PURIFIER } from "@/lib/constants";
import { purifierSizing } from "@/lib/purifier";

const DEFAULT_AREA_M2 = "12";

/** Clean-air delivery rate a purifier needs for one room, from its floor area and ceiling. */
export const PurifierSizer = (): ReactElement => {
  const [area, setArea] = useState(DEFAULT_AREA_M2);
  const [ceiling, setCeiling] = useState(String(PURIFIER.defaultCeilingM));
  const areaValue = Number(area);
  const ceilingValue = Number(ceiling);
  const valid =
    areaValue >= PURIFIER.minAreaM2 &&
    areaValue <= PURIFIER.maxAreaM2 &&
    ceilingValue >= PURIFIER.minCeilingM &&
    ceilingValue <= PURIFIER.maxCeilingM;
  const sizing = valid ? purifierSizing(areaValue, ceilingValue) : null;
  return (
    <section
      aria-labelledby="purifier-title"
      className="flex flex-col gap-3 rounded-xl border border-line p-4"
    >
      <h3 id="purifier-title" className={SECTION_HEADING}>
        Size a purifier for a bedroom
      </h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <NumberField
          id="purifier-area"
          label="Floor area (m²)"
          decimals
          max={PURIFIER.maxAreaM2}
          value={area}
          onChange={setArea}
        />
        <NumberField
          id="purifier-ceiling"
          label="Ceiling height (m)"
          decimals
          max={PURIFIER.maxCeilingM}
          value={ceiling}
          onChange={setCeiling}
        />
      </div>
      <p role="status" aria-live="polite" className="text-sm">
        {sizing === null
          ? `Enter an area between ${String(PURIFIER.minAreaM2)} and ${String(PURIFIER.maxAreaM2)} m² and a ceiling between ${String(PURIFIER.minCeilingM)} and ${String(PURIFIER.maxCeilingM)} m.`
          : `Look for a smoke CADR of at least ${String(sizing.cadrM3PerHour)} m³/h (${String(sizing.cadrCfm)} CFM): about ${String(PURIFIER.targetAirChangesPerHour)} complete air changes an hour for this ${String(sizing.roomVolumeM3)} m³ room, as AHAM recommends.`}
      </p>
    </section>
  );
};
