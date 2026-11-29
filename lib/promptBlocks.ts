import { aqiCategory } from "@/lib/aqi";
import { clockOf, POLLUTANT_LABELS, summarizeAir } from "@/lib/air/describe";
import { WHO_GUIDELINES } from "@/lib/constants";
import { EMISSION_FACTORS } from "@/lib/emissionFactors";
import { presentGroups } from "@/lib/household";
import {
  commuteModeLabel,
  COOKING_LABELS,
  EXERCISE_LABELS,
  GROUP_LABELS,
  HEATING_LABELS,
  HOME_TYPE_LABELS,
} from "@/lib/labels";
import type { AirSnapshot } from "@/lib/schema/air";
import type { Intake } from "@/lib/schema/intake";

export type Labeled = Record<string, string | number>;

const valueOrUnknown = (value: number | null, unit: string): string =>
  value === null ? "unknown" : `${String(value)} ${unit}`;

/** Live air data and the derived signals, in the words the plan should use. */
export const describeAir = (snapshot: AirSnapshot): Labeled => {
  const { current, hourly } = snapshot;
  const summary = summarizeAir(snapshot);
  const category = aqiCategory(current.usAqi);
  return {
    Place: snapshot.place.label,
    "Local time now": `${current.time.slice(0, 10)} ${clockOf(current.time)} (${snapshot.timezone})`,
    "US AQI": `${String(current.usAqi)} (${category.label})`,
    "PM2.5": `${String(current.pm25)} µg/m³, ${String(summary.pm25Multiple)}× the WHO 24-hour guideline of ${String(WHO_GUIDELINES.pm25)}`,
    "Main pollutant vs WHO guideline": POLLUTANT_LABELS[summary.dominant],
    "PM10 / NO2 / O3": `${String(current.pm10)} / ${String(current.no2)} / ${String(current.o3)} µg/m³`,
    Temperature: valueOrUnknown(current.temperatureC, "°C"),
    Wind: valueOrUnknown(current.windKmh, "km/h"),
    "Mixing layer height": valueOrUnknown(current.boundaryLayerM, "m"),
    "Stagnant air (calm wind, shallow mixing layer)": summary.stagnant ? "yes" : "no",
    "Cleanest daytime window": summary.windows
      ? `${summary.windows.cleanest.start}–${summary.windows.cleanest.end}, about ${String(summary.windows.cleanest.averagePm25)} µg/m³`
      : "not available",
    "Smokiest daytime window": summary.windows
      ? `${summary.windows.worst.start}–${summary.windows.worst.end}, about ${String(summary.windows.worst.averagePm25)} µg/m³`
      : "not available",
    "Hourly PM2.5 forecast (local HH:MM=µg/m³)": hourly
      .map((point) => `${clockOf(point.time)}=${String(Math.round(point.pm25))}`)
      .join(", "),
  };
};

const trip = (mode: Intake["travel"]["commuteMode"], km: number, days?: number): string => {
  if (mode === "none") {
    return commuteModeLabel(mode);
  }
  const perWeek = days === undefined ? "" : `, ${String(days)} days a week`;
  return `${commuteModeLabel(mode)}, ${String(km)} km each way${perWeek}`;
};

/** The household and lifestyle under the plain-language labels a family would use. */
export const describeHousehold = ({ household, home, travel }: Intake): Labeled => ({
  ...Object.fromEntries(
    presentGroups(household).map((group) => [GROUP_LABELS[group], household[group]]),
  ),
  Pets: household.pets ? "yes" : "no",
  Home: `${HOME_TYPE_LABELS[home.type]}, ${String(home.rooms)} rooms`,
  "Air purifiers": home.purifiers,
  Heating: HEATING_LABELS[home.heating],
  "Cooking fuel": COOKING_LABELS[home.cookingFuel],
  Commute: trip(travel.commuteMode, travel.commuteKm, travel.commuteDays),
  "School run": trip(travel.schoolRunMode, travel.schoolRunKm),
  "Outdoor exercise": EXERCISE_LABELS[travel.exerciseTime],
  "Groups present (health entries allowed only for these)": presentGroups(household).join(", "),
});

/** Transport modes the swaps may name, with the factor the app will apply. */
export const transportModeList = (): string =>
  Object.entries(EMISSION_FACTORS)
    .map(([mode, factor]) => `${mode} (${String(factor.kgCo2ePerKm)} kg/km)`)
    .join(", ");

/** "key: value" lines for a labeled block. */
export const toLines = (labeled: Labeled): string =>
  Object.entries(labeled)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join("\n");

/**
 * A delimited data block. Angle brackets in the content are replaced with look-alikes so user text
 * cannot close the block or open a new one.
 */
export const dataBlock = (tag: string, content: string): string =>
  `<${tag}>\n${content.replaceAll("<", "‹").replaceAll(">", "›")}\n</${tag}>`;
