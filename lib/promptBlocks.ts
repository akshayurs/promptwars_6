import { aqiCategory } from "@/lib/aqi";
import { POLLUTANT_LABELS, summarizeAir, windowRange } from "@/lib/air/describe";
import { clockOf, localDay } from "@/lib/localTime";
import { WHO_GUIDELINES } from "@/lib/constants";
import { EMISSION_FACTORS } from "@/lib/emissionFactors";
import { presentGroups, roundTripKmPerWeek } from "@/lib/household";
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

type Labeled = Record<string, string | number>;

const valueOrUnknown = (value: number | null, unit: string): string =>
  value === null ? "unknown" : `${String(value)} ${unit}`;

/**
 * Live air data and the derived signals, in the words the plan should use.
 * @internal Exported for focused tests; prompts reach it through `householdContext`.
 */
export const describeAir = (snapshot: AirSnapshot): Labeled => {
  const { current, hourly } = snapshot;
  const summary = summarizeAir(snapshot);
  const category = aqiCategory(current.usAqi);
  return {
    Place: snapshot.place.label,
    "Local time now": `${localDay(current.time)} ${clockOf(current.time)} (${snapshot.timezone})`,
    "US AQI": `${String(current.usAqi)} (${category.label})`,
    "PM2.5": `${String(current.pm25)} µg/m³, ${String(summary.pm25Multiple)}× the WHO 24-hour guideline of ${String(WHO_GUIDELINES.pm25)}`,
    "Main pollutant vs WHO guideline": POLLUTANT_LABELS[summary.dominant],
    "PM10 / NO2 / O3": `${String(current.pm10)} / ${String(current.no2)} / ${String(current.o3)} µg/m³`,
    Temperature: valueOrUnknown(current.temperatureC, "°C"),
    Wind: valueOrUnknown(current.windKmh, "km/h"),
    "Relative humidity": valueOrUnknown(current.humidity, "%"),
    "Mixing layer height": valueOrUnknown(current.boundaryLayerM, "m"),
    "Stagnant air (calm wind, shallow mixing layer)": summary.stagnant ? "yes" : "no",
    "Cleanest daytime window": summary.windows
      ? `${windowRange(summary.windows.cleanest)}, about ${String(summary.windows.cleanest.averagePm25)} µg/m³`
      : "not available",
    "Smokiest daytime window": summary.windows
      ? `${windowRange(summary.windows.worst)}, about ${String(summary.windows.worst.averagePm25)} µg/m³`
      : "not available",
    "Hourly PM2.5 forecast (local HH:MM=µg/m³)": hourly
      .map((point) => `${clockOf(point.time)}=${String(Math.round(point.pm25))}`)
      .join(", "),
  };
};

const trip = (mode: Intake["travel"]["commuteMode"], km: number, days: number): string =>
  mode === "none"
    ? commuteModeLabel(mode)
    : `${commuteModeLabel(mode)}, ${String(km)} km each way, ${String(days)} days a week (${String(roundTripKmPerWeek(km, days))} km a week)`;

// Indoor combustion that can build up carbon monoxide in a room sealed against smog.
const INDOOR_COMBUSTION_HEATING: ReadonlySet<string> = new Set(["coal", "wood", "kerosene", "gas"]);
const INDOOR_COMBUSTION_COOKING: ReadonlySet<string> = new Set(["biomass", "kerosene"]);

const burnsFuelIndoors = ({ heating, cookingFuel }: Intake["home"]): boolean =>
  INDOOR_COMBUSTION_HEATING.has(heating) || INDOOR_COMBUSTION_COOKING.has(cookingFuel);

/**
 * The household and lifestyle under the plain-language labels a family would use.
 * @internal Exported for focused tests; prompts reach it through `householdContext`.
 */
export const describeHousehold = ({ household, home, travel }: Intake): Labeled => ({
  ...Object.fromEntries(
    presentGroups(household).map((group) => [GROUP_LABELS[group], household[group]]),
  ),
  Pets: household.pets ? "yes" : "no",
  Home: `${HOME_TYPE_LABELS[home.type]}, ${String(home.rooms)} rooms`,
  "Air purifiers": home.purifiers,
  Heating: HEATING_LABELS[home.heating],
  "Cooking fuel": COOKING_LABELS[home.cookingFuel],
  "Burns fuel indoors (carbon-monoxide risk)": burnsFuelIndoors(home) ? "yes" : "no",
  Commute: trip(travel.commuteMode, travel.commuteKm, travel.commuteDays),
  "School run": trip(travel.schoolRunMode, travel.schoolRunKm, travel.schoolRunDays),
  "Outdoor exercise": EXERCISE_LABELS[travel.exerciseTime],
  "Groups present (health entries allowed only for these)": presentGroups(household).join(", "),
});

/**
 * Transport modes the swaps may name, with the factor the app will apply.
 * @internal Exported for focused tests; prompts reach it through `householdContext`.
 */
export const transportModeList = (): string =>
  Object.entries(EMISSION_FACTORS)
    .map(([mode, factor]) => `${mode} (${String(factor.kgCo2ePerKm)} kg/km)`)
    .join(", ");

/**
 * "key: value" lines for a labeled block.
 * @internal Exported for focused tests; prompts reach it through `householdContext`.
 */
export const toLines = (labeled: Labeled): string =>
  Object.entries(labeled)
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join("\n");

// After NFKC folds fullwidth and small forms onto ASCII, these remaining angle-bracket look-alikes
// (modifier letters, CJK, mathematical and ornamental brackets) are neutralised along with < and >.
const OPENING = /[<\u02C2\u3008\u27E8\u300A\u276E\u276C]/gu;
const CLOSING = /[>\u02C3\u3009\u27E9\u300B\u276F\u276D]/gu;

/** User text with every angle bracket, ASCII or look-alike, turned into ‹ or ›. */
const neutraliseBrackets = (content: string): string =>
  content.normalize("NFKC").replace(OPENING, "‹").replace(CLOSING, "›");

/**
 * A delimited data block. Angle brackets in the content are neutralised and callers give the tag a
 * per-request random suffix, so user text can neither close the block nor guess its name.
 */
export const dataBlock = (tag: string, content: string): string =>
  `<${tag}>\n${neutraliseBrackets(content)}\n</${tag}>`;

type Tags = {
  airData: string;
  household: string;
  notes: string;
  currentPlan: string;
  request: string;
};

/** This request's data-block tag names, each ending in its random boundary. */
export const tagsFor = (boundary: string): Tags => ({
  airData: `air_data_${boundary}`,
  household: `household_${boundary}`,
  notes: `notes_${boundary}`,
  currentPlan: `current_plan_${boundary}`,
  request: `request_${boundary}`,
});

/** The boundary notice and the air, household and notes blocks every prompt starts with. */
export const householdContext = (
  intake: Intake,
  snapshot: AirSnapshot,
  boundary: string,
): string[] => {
  const tags = tagsFor(boundary);
  return [
    `Data block tags in this message end in _${boundary}.`,
    dataBlock(tags.airData, toLines(describeAir(snapshot))),
    dataBlock(tags.household, toLines(describeHousehold(intake))),
    dataBlock(tags.notes, intake.notes.length > 0 ? intake.notes : "none"),
    `Transport modes for swaps (factor the app applies): ${transportModeList()}.`,
  ];
};
