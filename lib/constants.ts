export const SECOND_MS = 1_000;
export const MINUTE_MS = 60 * SECOND_MS;
export const DAY_MS = 24 * 60 * MINUTE_MS;
export const HTTP_TOO_MANY_REQUESTS = 429;

export const TRAVEL_MODES = [
  "walk",
  "cycle",
  "bus",
  "metro",
  "auto-rickshaw",
  "two-wheeler",
  "car-petrol",
  "car-diesel",
  "car-electric",
] as const;
export const COMMUTE_MODES = ["none", ...TRAVEL_MODES] as const;
export const HOME_TYPES = ["apartment", "house"] as const;
export const HEATING_SOURCES = ["none", "electric", "gas", "wood", "coal", "kerosene"] as const;
export const COOKING_FUELS = ["lpg", "piped-gas", "electric", "biomass", "kerosene"] as const;
export const EXERCISE_TIMES = ["none", "early-morning", "morning", "afternoon", "evening"] as const;
export const HOUSEHOLD_GROUPS = [
  "adults",
  "children",
  "olderAdults",
  "pregnant",
  "respiratory",
] as const;
export const ROUTINE_SETTINGS = ["indoor", "outdoor", "commute"] as const;
export const LEVELS = ["low", "medium", "high"] as const;
export const COST_TIERS = ["free", "low", "medium", "high"] as const;
export const SWAP_CATEGORIES = [
  "transport",
  "heating",
  "cooking",
  "waste",
  "energy",
  "other",
] as const;

export const LIMITS = {
  shortText: 80,
  labelText: 120,
  mediumText: 200,
  longText: 320,
  overviewText: 600,
  notesText: 500,
  minQueryChars: 2,
  minInstructionChars: 3,
  maxPeoplePerGroup: 20,
  maxPregnant: 5,
  maxRooms: 20,
  maxPurifiers: 10,
  maxCommuteKm: 200,
  maxSchoolRunKm: 100,
  daysPerWeek: 7,
  maxKmPerWeek: 3_000,
  maxKgCo2ePerWeek: 500,
  minRoutineMinutes: 5,
  maxRoutineMinutes: 240,
  routine: { min: 4, max: 14 },
  indoorHacks: { min: 3, max: 8 },
  hackSteps: { min: 1, max: 5 },
  swaps: { min: 2, max: 8 },
  health: { max: 5 },
  healthLines: { min: 1, max: 5 },
  community: { min: 2, max: 6 },
  places: 5,
  truncationMinKeepRatio: 0.6,
  requestBodyBytes: 65_536,
  cspReportBodyBytes: 8_192,
  upstreamBodyBytes: 262_144,
  /** Coordinates leave the browser rounded to two decimals (about 1 km). */
  coordinateDecimals: 2,
} as const;

/** Most client keys any per-client limiter remembers. */
const RATE_LIMIT_MAX_KEYS = 10_000;

export const API = {
  requestTimeoutMs: 45_000,
  modelRateLimit: { capacity: 10, refillPerSecond: 0.2, maxKeys: RATE_LIMIT_MAX_KEYS },
  dataRateLimit: { capacity: 30, refillPerSecond: 1, maxKeys: RATE_LIMIT_MAX_KEYS },
  cspReportRateLimit: { capacity: 20, refillPerSecond: 0.5, maxKeys: RATE_LIMIT_MAX_KEYS },
  /**
   * One strict bucket shared by every caller without a trusted address (no Vercel header and
   * TRUST_PROXY_HEADERS unset), so limits fail closed instead of being skipped.
   */
  unidentifiedRateLimit: {
    model: { capacity: 4, refillPerSecond: 0.05, maxKeys: 1 },
    data: { capacity: 20, refillPerSecond: 0.5, maxKeys: 1 },
    cspReport: { capacity: 10, refillPerSecond: 0.1, maxKeys: 1 },
  },
  /** Plans and refinements one client (or all unidentified callers together) may run per UTC day. */
  dailyModelRequestsPerClient: 30,
  /**
   * Time limits for stages of a request: the body's arrival, and an air lookup on the way to a
   * model call (which keeps the rest of the request's time for the model).
   */
  stageTimeoutMs: { body: 10_000, planAir: 10_000 },
  /** A retry only starts when at least this much of the request budget remains. */
  geminiMinRetryBudgetMs: 25_000,
  /** Process-wide air-data requests at once and per UTC day (Open-Meteo allows 10,000 calls). */
  dataCapacity: { maxConcurrent: 32, dailyBudget: 20_000 },
  rateLimitSweepIntervalMs: 1_000,
  ipv6KeyPrefixBits: 64,
  maxInFlightPerClient: 2,
  inFlightRetryAfterSeconds: 10,
  busyRetryAfterSeconds: 5,
  /** Process-wide cap on model generations running at once. */
  maxConcurrentGenerations: 8,
  /** Process-wide model calls (retries included) per UTC day; DAILY_MODEL_BUDGET overrides it. */
  dailyModelBudget: 2_000,
  maxDailyModelBudget: 1_000_000,
  geminiModel: "gemini-2.5-flash",
  geminiMaxOutputTokens: 12_288,
  geminiThinkingBudget: 512,
  geminiTemperature: { generate: 0.6, refine: 0.3 },
  /** One more attempt after a malformed reply or a busy (429/503) answer. */
  geminiRetries: 1,
  geminiBusyRetryDelayMs: 1_500,
  /** A busy model asking for a longer pause than this is not retried within the request. */
  geminiMaxBusyRetryDelayMs: 5_000,
  /** Share of a retry delay that is randomised so concurrent retries spread out. */
  retryJitterRatio: 0.5,
  geminiBusyStatuses: [HTTP_TOO_MANY_REQUESTS, 503],
  /** Random suffix on prompt data-block tags, so user text cannot guess the closing tag. */
  promptBoundaryChars: 12,
} as const;

export const OPEN_METEO = {
  geocodingUrl: "https://geocoding-api.open-meteo.com/v1/search",
  airQualityUrl: "https://air-quality-api.open-meteo.com/v1/air-quality",
  forecastUrl: "https://api.open-meteo.com/v1/forecast",
  timeoutMs: 8_000,
  retries: 1,
  retryDelayMs: 300,
  forecastDays: 2,
  cacheTtlMs: 15 * MINUTE_MS,
  cacheMaxEntries: 500,
  placeCacheTtlMs: DAY_MS,
  placeCacheMaxEntries: 1_000,
  attribution: "Open-Meteo (CAMS air quality, weather models)",
} as const;

/** WHO 2021 air quality guideline levels in µg/m³ (24-hour, ozone as 8-hour peak). */
export const WHO_GUIDELINES = { pm25: 15, pm10: 45, no2: 25, o3: 100, co: 4_000 } as const;

/** Calm wind and a shallow mixing layer trap smog near the ground (winter inversion). */
export const STAGNATION = { maxWindKmh: 7, maxBoundaryLayerM: 500 } as const;

/** Local hours [start, end) behind each usual outdoor-exercise choice in the intake. */
export const EXERCISE_HOURS = {
  "early-morning": [5, 8],
  morning: [8, 12],
  afternoon: [12, 17],
  evening: [17, 21],
} as const;

export const FORECAST = {
  horizonHours: 24,
  windowHours: 2,
  /** Outdoor windows are only suggested between these local hours. */
  firstActiveHour: 6,
  lastActiveHour: 21,
} as const;

/** AHAM guidance: clean-air delivery rate of about five room air changes per hour. */
export const PURIFIER = {
  targetAirChangesPerHour: 5,
  defaultCeilingM: 2.7,
  minAreaM2: 4,
  maxAreaM2: 200,
  minCeilingM: 2,
  maxCeilingM: 6,
  cubicMetresPerHourPerCfm: 1.699,
} as const;

export const WEEKS_PER_YEAR = 52;
export const PERCENT = 100;
/** 128-bit CSP nonces. */
export const CSP_NONCE_BYTES = 16;

export const WORKSPACE_VERSION = 1;
export const STORAGE_KEY = `clearair.workspace.v${String(WORKSPACE_VERSION)}`;
export const LONG_WAIT_NOTICE_MS = 10_000;
export const THEME_COLORS = { light: "#f6f8f7", dark: "#0b0f0e" } as const;
