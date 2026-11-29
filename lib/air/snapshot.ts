import type { AirQualityResponse, WeatherResponse } from "@/lib/air/openMeteoSchemas";
import { FORECAST } from "@/lib/constants";
import { oneDecimal } from "@/lib/math";
import type { AirSnapshot, HourlyAir, Place } from "@/lib/schema/air";

/** Length of the YYYY-MM-DDTHH prefix that identifies a forecast hour. */
const HOUR_KEY_LENGTH = "YYYY-MM-DDTHH".length;
/** Length of the YYYY-MM-DDTHH:MM local time the snapshot keeps. */
const MINUTE_KEY_LENGTH = "YYYY-MM-DDTHH:MM".length;

const toMinute = (localTime: string): string => localTime.slice(0, MINUTE_KEY_LENGTH);

const optional = (value: number | null | undefined): number | null =>
  value === null || value === undefined ? null : oneDecimal(value);

const hourKey = (localTime: string): string => localTime.slice(0, HOUR_KEY_LENGTH);

const valueByHour = (
  times: readonly string[],
  values: ReadonlyArray<number | null>,
): Map<string, number | null> =>
  new Map(times.map((time, index) => [hourKey(time), values[index] ?? null]));

type SnapshotParts = {
  place: Place;
  air: AirQualityResponse;
  weather: WeatherResponse;
  fetchedAt: Date;
};

const forecastHours = (air: AirQualityResponse, wind: Map<string, number | null>): HourlyAir[] => {
  const currentHour = hourKey(air.current.time);
  const start = Math.max(
    0,
    air.hourly.time.findIndex((time) => hourKey(time) === currentHour),
  );
  return air.hourly.time
    .slice(start, start + FORECAST.horizonHours)
    .flatMap((time, offset): HourlyAir[] => {
      const pm25 = air.hourly.pm2_5[start + offset];
      if (pm25 === null || pm25 === undefined) {
        return [];
      }
      const usAqi = air.hourly.us_aqi[start + offset];
      return [
        {
          time: toMinute(time),
          pm25: oneDecimal(pm25),
          usAqi: optional(usAqi),
          windKmh: optional(wind.get(hourKey(time))),
        },
      ];
    });
};

/** Joins the air-quality and weather responses into one snapshot in the place's local time. */
export const buildSnapshot = ({ place, air, weather, fetchedAt }: SnapshotParts): AirSnapshot => {
  const wind = valueByHour(weather.hourly.time, weather.hourly.wind_speed_10m);
  const mixing = valueByHour(weather.hourly.time, weather.hourly.boundary_layer_height);
  const { current } = air;
  return {
    place,
    timezone: air.timezone,
    fetchedAt: fetchedAt.toISOString(),
    current: {
      time: toMinute(current.time),
      usAqi: Math.round(current.us_aqi),
      pm25: oneDecimal(current.pm2_5),
      pm10: oneDecimal(current.pm10),
      no2: oneDecimal(current.nitrogen_dioxide),
      o3: oneDecimal(current.ozone),
      co: oneDecimal(current.carbon_monoxide),
      temperatureC: optional(weather.current.temperature_2m),
      windKmh: optional(weather.current.wind_speed_10m),
      humidity: optional(weather.current.relative_humidity_2m),
      boundaryLayerM: optional(mixing.get(hourKey(current.time))),
    },
    hourly: forecastHours(air, wind),
  };
};
