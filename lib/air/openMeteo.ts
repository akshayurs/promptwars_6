import "server-only";

import { createTtlCache, type TtlCache } from "@/lib/air/cache";
import {
  createJsonFetcher,
  UNAVAILABLE,
  withParams,
  type FetchLike,
  type JsonFetcherOptions,
} from "@/lib/air/fetchJson";
import {
  AirQualityResponseSchema,
  GeocodingResponseSchema,
  WeatherResponseSchema,
  type GeocodingResponse,
} from "@/lib/air/openMeteoSchemas";
import { createCachedLoader } from "@/lib/air/singleFlight";
import { buildSnapshot } from "@/lib/air/snapshot";
import { LIMITS, OPEN_METEO } from "@/lib/constants";
import { systemClock, type Clock } from "@/lib/dates";
import { roundCoordinate } from "@/lib/geo";
import { sanitizeText } from "@/lib/sanitize";
import { AirSnapshotSchema, PlaceSchema, type AirSnapshot, type Place } from "@/lib/schema/air";
import { UpstreamError } from "@/lib/upstream";

export type AirDataClient = {
  searchPlaces(query: string, signal: AbortSignal): Promise<Place[]>;
  snapshot(place: Place, signal: AbortSignal): Promise<AirSnapshot>;
};

export type AirDataOptions = {
  fetch?: FetchLike;
  clock?: Clock;
  cache?: TtlCache<AirSnapshot>;
  placeCache?: TtlCache<Place[]>;
  fetcher?: JsonFetcherOptions;
};

type GeocodingResult = NonNullable<GeocodingResponse["results"]>[number];

const labelPart = (part: string | undefined): string =>
  sanitizeText(part ?? "", { multiline: false }).trim();

// Upstream labels are cleaned and validated like user text; a result that fails is dropped.
const toPlaces = (results: readonly GeocodingResult[]): Place[] =>
  results.flatMap(({ name, admin1, country, latitude, longitude }) => {
    const place = PlaceSchema.safeParse({
      label: [name, admin1, country]
        .map(labelPart)
        .filter((part) => part.length > 0)
        .join(", ")
        .slice(0, LIMITS.labelText),
      latitude: roundCoordinate(latitude),
      longitude: roundCoordinate(longitude),
    });
    return place.success ? [place.data] : [];
  });

const queryKey = (query: string): string =>
  query.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();

const roundedCoordinates = ({ latitude, longitude }: Place): Omit<Place, "label"> => ({
  latitude: roundCoordinate(latitude),
  longitude: roundCoordinate(longitude),
});

const coordinateKey = (place: Place): string => {
  const { latitude, longitude } = roundedCoordinates(place);
  return `${String(latitude)},${String(longitude)}`;
};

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

/**
 * Open-Meteo geocoding and air-quality client. Place searches are cached per normalised query and
 * snapshots per ~1 km cell; concurrent misses share one upstream load.
 */
export const createAirDataClient = ({
  fetch = globalThis.fetch,
  clock = systemClock,
  cache = createTtlCache({ ttlMs: OPEN_METEO.cacheTtlMs, maxEntries: OPEN_METEO.cacheMaxEntries }),
  placeCache = createTtlCache({
    ttlMs: OPEN_METEO.placeCacheTtlMs,
    maxEntries: OPEN_METEO.placeCacheMaxEntries,
  }),
  fetcher = {},
}: AirDataOptions = {}): AirDataClient => {
  const getJson = createJsonFetcher(fetch, fetcher);
  const loadPlaces = createCachedLoader(placeCache);
  const loadSnapshot = createCachedLoader(cache);
  return {
    searchPlaces(query, signal) {
      const url = withParams(OPEN_METEO.geocodingUrl, {
        name: query,
        count: String(LIMITS.places),
        language: "en",
        format: "json",
      });
      return loadPlaces(
        queryKey(query),
        async (loadSignal) => {
          const { results = [] } = await getJson(url, GeocodingResponseSchema, loadSignal);
          return toPlaces(results);
        },
        signal,
      );
    },
    async snapshot(place, signal) {
      const shared = await loadSnapshot(
        coordinateKey(place),
        async (loadSignal) => {
          const [air, weather] = await Promise.all([
            getJson(airUrl(place), AirQualityResponseSchema, loadSignal),
            getJson(weatherUrl(place), WeatherResponseSchema, loadSignal),
          ]);
          const built = AirSnapshotSchema.safeParse(
            buildSnapshot({ place, air, weather, fetchedAt: clock() }),
          );
          if (!built.success) {
            throw new UpstreamError("malformed", UNAVAILABLE);
          }
          return built.data;
        },
        signal,
      );
      // The caller's label, with its coordinates at the same ~1 km precision as the cache key.
      return { ...shared, place: { ...place, ...roundedCoordinates(place) } };
    },
  };
};
