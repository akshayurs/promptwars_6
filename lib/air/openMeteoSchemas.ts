import { z } from "zod";

const reading = z.number().nullable();
const readings = z.array(reading);

export const GeocodingResponseSchema = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        country: z.string().optional(),
        admin1: z.string().optional(),
      }),
    )
    .optional(),
});

export const AirQualityResponseSchema = z.object({
  timezone: z.string().min(1),
  current: z.object({
    time: z.string(),
    us_aqi: z.number(),
    pm2_5: z.number(),
    pm10: z.number(),
    nitrogen_dioxide: z.number(),
    ozone: z.number(),
    carbon_monoxide: z.number(),
  }),
  hourly: z.object({ time: z.array(z.string()), pm2_5: readings, us_aqi: readings }),
});

export const WeatherResponseSchema = z.object({
  current: z.object({
    temperature_2m: reading,
    wind_speed_10m: reading,
    relative_humidity_2m: reading,
  }),
  hourly: z.object({
    time: z.array(z.string()),
    wind_speed_10m: readings,
    boundary_layer_height: readings,
  }),
});

export type GeocodingResponse = z.infer<typeof GeocodingResponseSchema>;
export type AirQualityResponse = z.infer<typeof AirQualityResponseSchema>;
export type WeatherResponse = z.infer<typeof WeatherResponseSchema>;
