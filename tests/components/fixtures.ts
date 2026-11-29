import { WORKSPACE_VERSION } from "@/lib/constants";
import type { AirSnapshot, HourlyAir } from "@/lib/schema/air";
import type { Intake } from "@/lib/schema/intake";
import type { Plan, RoutineItem, Swap } from "@/lib/schema/plan";
import type { PlanResponse } from "@/lib/schema/api";
import type { StoredWorkspace } from "@/lib/schema/workspace";

export const IDS = {
  routineWake: "00000000-0000-4000-8000-000000000001",
  routineCommute: "00000000-0000-4000-8000-000000000002",
  routineWalk: "00000000-0000-4000-8000-000000000003",
  routineEvening: "00000000-0000-4000-8000-000000000004",
  hackSeal: "00000000-0000-4000-8000-000000000011",
  hackPurifier: "00000000-0000-4000-8000-000000000012",
  hackCook: "00000000-0000-4000-8000-000000000013",
  swapTransport: "00000000-0000-4000-8000-000000000021",
  swapCooking: "00000000-0000-4000-8000-000000000022",
  healthRespiratory: "00000000-0000-4000-8000-000000000031",
  healthChildren: "00000000-0000-4000-8000-000000000032",
  communityOne: "00000000-0000-4000-8000-000000000041",
  communityTwo: "00000000-0000-4000-8000-000000000042",
} as const;

/** Forecast PM2.5 by local hour: cleanest 13:00 to 15:00, smokiest around 19:00 to 21:00. */
const HOURLY_PM25: readonly number[] = [
  100, 100, 100, 100, 100, 100, 110, 120, 140, 110, 90, 60, 40, 20, 20, 60, 70, 80, 90, 150, 200,
  200, 120, 110,
];

const hourlyPoint = (pm25: number, hour: number): HourlyAir => ({
  time: `2029-06-01T${String(hour).padStart(2, "0")}:00`,
  pm25,
  usAqi: null,
  windKmh: 3,
});

export const makeHourly = (): HourlyAir[] => HOURLY_PM25.map(hourlyPoint);

export const makeAir = (overrides: Partial<AirSnapshot> = {}): AirSnapshot => ({
  place: { label: "Delhi, India", latitude: 28.61, longitude: 77.21 },
  timezone: "Asia/Kolkata",
  fetchedAt: "2029-06-01T12:00:00.000Z",
  current: {
    time: "2029-06-01T12:00",
    usAqi: 168,
    pm25: 112,
    pm10: 180,
    no2: 40,
    o3: 20,
    co: 800,
    temperatureC: 7,
    windKmh: 3,
    humidity: 70,
    boundaryLayerM: 250,
  },
  hourly: makeHourly(),
  ...overrides,
});

export const makeIntake = (overrides: Partial<Intake> = {}): Intake => ({
  place: { label: "Delhi, India", latitude: 28.61, longitude: 77.21 },
  household: { adults: 2, children: 1, olderAdults: 0, pregnant: 0, respiratory: 1, pets: false },
  home: { type: "apartment", rooms: 3, purifiers: 0, heating: "none", cookingFuel: "lpg" },
  travel: {
    commuteMode: "car-petrol",
    commuteKm: 12,
    commuteDays: 5,
    schoolRunMode: "two-wheeler",
    schoolRunKm: 4,
    exerciseTime: "morning",
  },
  notes: "",
  ...overrides,
});

export const makeRoutineItem = (overrides: Partial<RoutineItem> = {}): RoutineItem => ({
  id: IDS.routineWalk,
  time: "14:00",
  durationMinutes: 30,
  setting: "outdoor",
  title: "Afternoon walk",
  action: "Walk the children around the park.",
  why: "The air is cleanest in the early afternoon.",
  ...overrides,
});

export const makeSwap = (overrides: Partial<Swap> = {}): Swap => ({
  id: IDS.swapCooking,
  category: "cooking",
  current: "LPG stove",
  alternative: "Induction hob",
  why: "No combustion indoors.",
  exposureEffect: "Less NO2 in the kitchen.",
  estimatedKgCo2ePerWeek: 2.5,
  estimateBasis: "Four meals a week on induction",
  ...overrides,
});

/** A swap that carries neither a transport change nor an estimate, so it has no CO2e impact. */
export const makeBareSwap = (): Swap => {
  const { id, category, current, alternative, why, exposureEffect } = makeSwap();
  return { id, category, current, alternative, why, exposureEffect };
};

export const makePlan = (overrides: Partial<Plan> = {}): Plan => ({
  headline: "Smog is heavy today; go out after lunch",
  overview: "Air is stagnant, so plan outdoor time for the cleaner early afternoon.",
  routine: [
    {
      id: IDS.routineWake,
      time: "07:00",
      durationMinutes: 20,
      setting: "indoor",
      title: "Seal the windows",
      action: "Keep windows shut and run the purifier.",
      why: "Morning PM2.5 is high.",
    },
    {
      id: IDS.routineCommute,
      time: "08:30",
      durationMinutes: 40,
      setting: "commute",
      title: "Commute by metro",
      action: "Take the metro instead of the car.",
      why: "Cuts emissions and time in traffic.",
    },
    makeRoutineItem(),
    {
      id: IDS.routineEvening,
      time: "20:00",
      durationMinutes: 60,
      setting: "indoor",
      title: "Indoor evening",
      action: "Cook with the extractor on and stay in.",
      why: "The evening is the smokiest period.",
    },
  ],
  indoorHacks: [
    {
      id: IDS.hackSeal,
      title: "Seal door gaps",
      steps: ["Fit draught strips", "Close vents at peak hours"],
      cost: "low",
      effort: "low",
      impact: "medium",
      why: "Fewer particles get inside.",
    },
    {
      id: IDS.hackPurifier,
      title: "Run a HEPA purifier",
      steps: ["Place it in the bedroom", "Run it on high for an hour"],
      cost: "high",
      effort: "low",
      impact: "high",
      why: "HEPA filters remove fine particles.",
    },
    {
      id: IDS.hackCook,
      title: "Ventilate while cooking",
      steps: ["Use the extractor fan"],
      cost: "free",
      effort: "medium",
      impact: "low",
      why: "Cooking adds particles.",
    },
  ],
  swaps: [
    {
      id: IDS.swapTransport,
      category: "transport",
      current: "Petrol car commute",
      alternative: "Metro commute",
      why: "Fewer cars on the road.",
      exposureEffect: "Less exhaust on your street.",
      transport: { fromMode: "car-petrol", toMode: "metro", kmPerWeek: 60 },
    },
    makeSwap(),
  ],
  health: [
    {
      id: IDS.healthRespiratory,
      group: "respiratory",
      advice: ["Keep a rescue inhaler close"],
      warningSigns: ["Wheezing", "Chest tightness"],
    },
    {
      id: IDS.healthChildren,
      group: "children",
      advice: ["Play indoors today"],
      warningSigns: ["Persistent cough"],
    },
  ],
  community: [
    {
      id: IDS.communityOne,
      title: "Ask the school to move PE indoors",
      how: "Write to the head teacher with today's forecast.",
      impact: "Keeps children out of the smokiest hours.",
    },
    {
      id: IDS.communityTwo,
      title: "Start a car-pool",
      how: "Share the school run with two neighbours.",
      impact: "Fewer cars at the gate.",
    },
  ],
  ...overrides,
});

export const makePlanResponse = (overrides: Partial<PlanResponse> = {}): PlanResponse => ({
  plan: makePlan(),
  air: makeAir(),
  ...overrides,
});

export const makeWorkspace = (overrides: Partial<StoredWorkspace> = {}): StoredWorkspace => ({
  version: WORKSPACE_VERSION,
  intake: makeIntake(),
  plan: makePlan(),
  air: makeAir(),
  commitments: [],
  previous: null,
  ...overrides,
});
