import { z } from "zod";

import { LIMITS } from "@/lib/constants";

const reading = z.number().nullable();
const readings = z.array(reading);
const text = z.string().max(LIMITS.labelText);
// Open-Meteo answers in local ISO time, e.g. "2029-06-01T16:00".
const localTime = z.string().max(LIMITS.shortText);
const localTimes = z.array(localTime);
// IANA zone names such as "Asia/Kolkata", "America/Argentina/Buenos_Aires" or "Etc/GMT+5".
const IANA_ZONE = /^[A-Za-z][A-Za-z0-9_+\-/]*$/u;

export const GeocodingResponseSchema = z.object({
  results: z
    .array(
      z.object({
        name: text,
        latitude: z.number(),
        longitude: z.number(),
        country: text.optional(),
        admin1: text.optional(),
      }),
    )
    .optional(),
});

export const AirQualityResponseSchema = z.object({
  timezone: z.string().min(1).max(LIMITS.shortText).regex(IANA_ZONE),
  current: z.object({
    time: localTime,
    us_aqi: z.number(),
    pm2_5: z.number(),
    pm10: z.number(),
    nitrogen_dioxide: z.number(),
    ozone: z.number(),
    carbon_monoxide: z.number(),
  }),
  hourly: z.object({ time: localTimes, pm2_5: readings, us_aqi: readings }),
});

export const WeatherResponseSchema = z.object({
  current: z.object({
    temperature_2m: reading,
    wind_speed_10m: reading,
    relative_humidity_2m: reading,
  }),
  hourly: z.object({
    time: localTimes,
    wind_speed_10m: readings,
    boundary_layer_height: readings,
  }),
});

export type GeocodingResponse = z.infer<typeof GeocodingResponseSchema>;
export type AirQualityResponse = z.infer<typeof AirQualityResponseSchema>;
export type WeatherResponse = z.infer<typeof WeatherResponseSchema>;
