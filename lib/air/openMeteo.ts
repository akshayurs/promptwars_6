import "server-only";

import { createTtlCache, type TtlCache } from "@/lib/air/cache";
import { createJsonFetcher, withParams, type FetchLike } from "@/lib/air/fetchJson";
import {
  AirQualityResponseSchema,
  GeocodingResponseSchema,
  WeatherResponseSchema,
  type GeocodingResponse,
} from "@/lib/air/openMeteoSchemas";
import { buildSnapshot } from "@/lib/air/snapshot";
import { LIMITS, OPEN_METEO } from "@/lib/constants";
import { systemClock, type Clock } from "@/lib/dates";
import { roundCoordinate } from "@/lib/geo";
import type { AirSnapshot, Place } from "@/lib/schema/air";

export type AirDataClient = {
  searchPlaces(query: string, signal: AbortSignal): Promise<Place[]>;
  snapshot(place: Place, signal: AbortSignal): Promise<AirSnapshot>;
};

export type AirDataOptions = { fetch?: FetchLike; clock?: Clock; cache?: TtlCache<AirSnapshot> };

type GeocodingResult = NonNullable<GeocodingResponse["results"]>[number];

const toPlace = ({ name, admin1, country, latitude, longitude }: GeocodingResult): Place => ({
  label: [name, admin1, country]
    .filter((part) => part !== undefined && part.length > 0)
    .join(", ")
    .slice(0, LIMITS.labelText),
  latitude: roundCoordinate(latitude),
  longitude: roundCoordinate(longitude),
});

const coordinateKey = ({ latitude, longitude }: Place): string =>
  `${String(roundCoordinate(latitude))},${String(roundCoordinate(longitude))}`;

const locationParams = (place: Place): Record<string, string> => ({
  latitude: String(roundCoordinate(place.latitude)),
  longitude: String(roundCoordinate(place.longitude)),
  timezone: "auto",
  forecast_days: String(OPEN_METEO.forecastDays),
});

const airUrl = (place: Place): string =>
  withParams(OPEN_METEO.airQualityUrl, {
    ...locationParams(place),
    current: "us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide",
    hourly: "pm2_5,us_aqi",
  });

const weatherUrl = (place: Place): string =>
  withParams(OPEN_METEO.forecastUrl, {
    ...locationParams(place),
    current: "temperature_2m,wind_speed_10m,relative_humidity_2m",
    hourly: "wind_speed_10m,boundary_layer_height",
  });

/** Open-Meteo geocoding and air-quality client; snapshots are cached per ~1 km cell. */
export const createAirDataClient = ({
  fetch = globalThis.fetch,
  clock = systemClock,
  cache = createTtlCache({ ttlMs: OPEN_METEO.cacheTtlMs, maxEntries: OPEN_METEO.cacheMaxEntries }),
}: AirDataOptions = {}): AirDataClient => {
  const getJson = createJsonFetcher(fetch);
  return {
    async searchPlaces(query, signal) {
      const url = withParams(OPEN_METEO.geocodingUrl, {
        name: query,
        count: String(LIMITS.places),
        language: "en",
        format: "json",
      });
      const { results = [] } = await getJson(url, GeocodingResponseSchema, signal);
      return results.map(toPlace);
    },
    async snapshot(place, signal) {
      const key = coordinateKey(place);
      const cached = cache.get(key);
      if (cached !== undefined) {
        return { ...cached, place };
      }
      const [air, weather] = await Promise.all([
        getJson(airUrl(place), AirQualityResponseSchema, signal),
        getJson(weatherUrl(place), WeatherResponseSchema, signal),
      ]);
      const snapshot = buildSnapshot({ place, air, weather, fetchedAt: clock() });
      cache.set(key, snapshot);
      return snapshot;
    },
  };
};
