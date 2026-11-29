import { PURIFIER } from "@/lib/constants";

export type PurifierSizing = { cadrM3PerHour: number; cadrCfm: number; roomVolumeM3: number };

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

/** Clean-air delivery rate a room needs for about five air changes an hour (AHAM guidance). */
export const purifierSizing = (areaM2: number, ceilingM: number): PurifierSizing => {
  const area = clamp(areaM2, PURIFIER.minAreaM2, PURIFIER.maxAreaM2);
  const ceiling = clamp(ceilingM, PURIFIER.minCeilingM, PURIFIER.maxCeilingM);
  const roomVolumeM3 = Math.round(area * ceiling);
  const cadrM3PerHour = Math.round(area * ceiling * PURIFIER.targetAirChangesPerHour);
  return {
    roomVolumeM3,
    cadrM3PerHour,
    cadrCfm: Math.round(cadrM3PerHour / PURIFIER.cubicMetresPerHourPerCfm),
  };
};
