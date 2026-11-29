import { WORKSPACE_VERSION } from "@/lib/constants";
import type { AirSnapshot, HourlyAir, Place } from "@/lib/schema/air";
import type { PlanResponse } from "@/lib/schema/api";
import type { Intake } from "@/lib/schema/intake";
import type { Plan, PlanContent } from "@/lib/schema/plan";
import type { StoredWorkspace } from "@/lib/schema/workspace";

export const PLACE: Place = {
  label: "Delhi, National Capital Territory of Delhi, India",
  latitude: 28.65,
  longitude: 77.23,
};

/** PM2.5 by local hour from 16:00 today to 15:00 tomorrow: cleanest 13–15, smokiest 20–22. */
const PM25_BY_HOUR: Record<number, number> = {
  16: 90,
  17: 130,
  18: 160,
  19: 190,
  20: 220,
  21: 230,
  22: 225,
  23: 210,
  0: 200,
  1: 195,
  2: 190,
  3: 185,
  4: 180,
  5: 180,
  6: 175,
  7: 170,
  8: 160,
  9: 140,
  10: 110,
  11: 90,
  12: 80,
  13: 70,
  14: 72,
  15: 85,
};

const pad = (value: number): string => String(value).padStart(2, "0");

export const makeHourly = (): HourlyAir[] =>
  Array.from({ length: 24 }, (_, offset) => {
    const hour = (16 + offset) % 24;
    const day = offset < 8 ? "2029-06-01" : "2029-06-02";
    return {
      time: `${day}T${pad(hour)}:00`,
      pm25: PM25_BY_HOUR[hour] ?? 0,
      usAqi: 150,
      windKmh: 4,
    };
  });

export const makeAir = (overrides: Partial<AirSnapshot> = {}): AirSnapshot => ({
  place: PLACE,
  timezone: "Asia/Kolkata",
  fetchedAt: "2029-06-01T10:30:00.000Z",
  current: {
    time: "2029-06-01T16:00",
    usAqi: 228,
    pm25: 87.3,
    pm10: 89.2,
    no2: 63.6,
    o3: 127,
    co: 1050,
    temperatureC: 12.5,
    windKmh: 3.1,
    humidity: 62,
    boundaryLayerM: 180,
  },
  hourly: makeHourly(),
  ...overrides,
});

export const makeIntake = (overrides: Partial<Intake> = {}): Intake => ({
  place: PLACE,
  household: { adults: 2, children: 1, olderAdults: 1, pregnant: 0, respiratory: 1, pets: false },
  home: { type: "apartment", rooms: 3, purifiers: 0, heating: "coal", cookingFuel: "lpg" },
  travel: {
    commuteMode: "car-petrol",
    commuteKm: 12,
    commuteDays: 5,
    schoolRunMode: "two-wheeler",
    schoolRunKm: 3,
    schoolRunDays: 5,
    exerciseTime: "early-morning",
  },
  notes: "My son has asthma.",
  ...overrides,
});

export const makeContent = (): PlanContent => ({
  headline: "Very unhealthy air today: keep outdoor time to the early afternoon.",
  overview: "PM2.5 is almost six times the WHO guideline and calm air is trapping it.",
  routine: [
    {
      time: "20:00",
      durationMinutes: 30,
      setting: "indoor",
      title: "Seal the bedroom",
      action: "Close windows and run the purifier.",
      why: "The evening peak is the smokiest time.",
    },
    {
      time: "13:00",
      durationMinutes: 45,
      setting: "outdoor",
      title: "Walk at the cleanest hour",
      action: "Take the walk after lunch.",
      why: "PM2.5 is lowest then.",
    },
    {
      time: "08:30",
      durationMinutes: 40,
      setting: "commute",
      title: "Metro to work",
      action: "Take the metro instead of the car.",
      why: "Less exhaust and less in-car exposure.",
    },
    {
      time: "07:00",
      durationMinutes: 30,
      setting: "indoor",
      title: "Indoor yoga",
      action: "Move morning exercise indoors.",
      why: "Morning air is near the daily peak.",
    },
  ],
  indoorHacks: [
    {
      title: "Box-fan filter",
      steps: ["Tape a MERV 13 filter to a box fan."],
      cost: "low",
      effort: "low",
      impact: "high",
      why: "Cuts indoor particles quickly.",
    },
    {
      title: "Wet mopping",
      steps: ["Mop floors daily."],
      cost: "free",
      effort: "low",
      impact: "medium",
      why: "Stops settled dust being stirred up.",
    },
    {
      title: "Seal window gaps",
      steps: ["Use foam tape on gaps."],
      cost: "low",
      effort: "medium",
      impact: "medium",
      why: "Keeps outdoor smog out.",
    },
  ],
  swaps: [
    {
      category: "transport",
      current: "Driving a petrol car to work",
      alternative: "Metro three days a week",
      why: "Cuts exhaust on your route.",
      exposureEffect: "Less time breathing traffic fumes.",
      transport: { fromMode: "car-petrol", toMode: "metro", kmPerWeek: 72 },
    },
    {
      category: "heating",
      current: "Coal angithi in the evening",
      alternative: "Electric oil heater",
      why: "Coal smoke is the worst indoor source.",
      exposureEffect: "Removes indoor smoke entirely.",
      estimatedKgCo2ePerWeek: 9,
      estimateBasis: "2 kg coal a night replaced by grid power.",
    },
  ],
  health: [
    { group: "children", advice: ["Keep play indoors."], warningSigns: ["Wheezing"] },
    {
      group: "respiratory",
      advice: ["Carry the reliever inhaler."],
      warningSigns: ["Breathlessness at rest"],
    },
  ],
  community: [
    {
      title: "School AQI flags",
      how: "Ask the school to fly AQI flags.",
      impact: "Children skip outdoor drills on bad days.",
    },
    {
      title: "Report open burning",
      how: "Use the city app to report garbage burning.",
      impact: "Removes a local smoke source.",
    },
  ],
});

/** Deterministic UUIDs: 00000000-0000-4000-8000-000000000001, …002, …; each factory counts alone. */
export const sequentialIds = (): (() => string) => {
  let counter = 0;
  return () => {
    counter += 1;
    return `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
  };
};

export const makePlan = (): Plan => {
  const nextId = sequentialIds();
  const content = makeContent();
  const tag = <T extends object>(items: readonly T[]): Array<T & { id: string }> =>
    items.map((item) => ({ ...item, id: nextId() }));
  return {
    ...content,
    routine: tag(content.routine),
    indoorHacks: tag(content.indoorHacks),
    swaps: tag(content.swaps),
    health: tag(content.health),
    community: tag(content.community),
  };
};

export const makeResponse = (): PlanResponse => ({ plan: makePlan(), air: makeAir() });

export const makeWorkspace = (overrides: Partial<StoredWorkspace> = {}): StoredWorkspace => ({
  version: WORKSPACE_VERSION,
  intake: makeIntake(),
  plan: makePlan(),
  air: makeAir(),
  commitments: [],
  previous: null,
  ...overrides,
});
