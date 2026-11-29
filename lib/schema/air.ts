import { z } from "zod";

import { LIMITS } from "@/lib/constants";
import { userText } from "@/lib/schema/text";

const LOCAL_HOUR = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/u;

const CoordinatesSchema = z
  .object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  })
  .strict();

export const PlaceSchema = CoordinatesSchema.extend({
  label: userText(LIMITS.labelText),
}).strict();

export const PlaceQuerySchema = z
  .object({ query: userText(LIMITS.shortText, LIMITS.minQueryChars) })
  .strict();

const concentration = z.number().min(0).max(100_000);

const HourlyAirSchema = z
  .object({
    time: z.string().regex(LOCAL_HOUR),
    pm25: concentration,
    usAqi: z.number().min(0).max(1_000).nullable(),
    windKmh: z.number().min(0).max(500).nullable(),
  })
  .strict();

const CurrentAirSchema = z
  .object({
    time: z.string().regex(LOCAL_HOUR),
    usAqi: z.number().min(0).max(1_000),
    pm25: concentration,
    pm10: concentration,
    no2: concentration,
    o3: concentration,
    co: concentration,
    temperatureC: z.number().min(-90).max(70).nullable(),
    windKmh: z.number().min(0).max(500).nullable(),
    humidity: z.number().min(0).max(100).nullable(),
    boundaryLayerM: z.number().min(0).max(10_000).nullable(),
  })
  .strict();

/** Live conditions and the next day of hourly forecast, in the place's local time. */
export const AirSnapshotSchema = z
  .object({
    place: PlaceSchema,
    timezone: z.string().min(1).max(LIMITS.shortText),
    fetchedAt: z.iso.datetime(),
    current: CurrentAirSchema,
    hourly: z.array(HourlyAirSchema).max(48),
  })
  .strict();

export type Place = z.infer<typeof PlaceSchema>;
export type HourlyAir = z.infer<typeof HourlyAirSchema>;
export type CurrentAir = z.infer<typeof CurrentAirSchema>;
export type AirSnapshot = z.infer<typeof AirSnapshotSchema>;
