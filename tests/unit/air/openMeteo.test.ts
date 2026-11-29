import { describe, expect, it, vi } from "vitest";

import { createAirDataClient } from "@/lib/air/openMeteo";
import type { FetchLike } from "@/lib/air/fetchJson";

import { PLACE } from "../../fixtures";

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status });

const times = ["2029-06-01T16:00", "2029-06-01T17:00"];
const AIR_BODY = {
  timezone: "Asia/Kolkata",
  current: {
    time: "2029-06-01T16:30",
    us_aqi: 200,
    pm2_5: 80,
    pm10: 90,
    nitrogen_dioxide: 40,
    ozone: 50,
    carbon_monoxide: 900,
  },
  hourly: { time: times, pm2_5: [80, 90], us_aqi: [200, 210] },
};
const WEATHER_BODY = {
  current: { temperature_2m: 10, wind_speed_10m: 2, relative_humidity_2m: 70 },
  hourly: { time: times, wind_speed_10m: [2, 3], boundary_layer_height: [150, 160] },
};

const routedFetch = (): ReturnType<typeof vi.fn<FetchLike>> =>
  vi.fn<FetchLike>((url) =>
    Promise.resolve(json(url.startsWith("https://air-quality-api") ? AIR_BODY : WEATHER_BODY)),
  );

const signal = new AbortController().signal;
const clock = (): Date => new Date("2029-06-01T11:00:00Z");

describe("searchPlaces", () => {
  it("labels matches with region and country and rounds coordinates", async () => {
    const fetch = vi.fn<FetchLike>().mockResolvedValue(
      json({
        results: [
          {
            name: "Delhi",
            latitude: 28.65195,
            longitude: 77.23149,
            admin1: "Delhi",
            country: "India",
          },
          {
            name: "Delhi",
            latitude: 42.27814,
            longitude: -74.91599,
            admin1: "",
            country: "United States",
          },
          { name: "Nowhere", latitude: 1, longitude: 2 },
        ],
      }),
    );
    const places = await createAirDataClient({ fetch }).searchPlaces("Delhi", signal);
    expect(places).toEqual([
      { label: "Delhi, Delhi, India", latitude: 28.65, longitude: 77.23 },
      { label: "Delhi, United States", latitude: 42.28, longitude: -74.92 },
      { label: "Nowhere", latitude: 1, longitude: 2 },
    ]);
    const url = new URL(fetch.mock.calls[0]?.[0] ?? "");
    expect(url.origin).toBe("https://geocoding-api.open-meteo.com");
    expect(url.searchParams.get("name")).toBe("Delhi");
    expect(url.searchParams.get("count")).toBe("5");
  });

  it("returns no places when the service finds none", async () => {
    const fetch = vi.fn<FetchLike>().mockResolvedValue(json({ generationtime_ms: 0.1 }));
    await expect(createAirDataClient({ fetch }).searchPlaces("zzzz", signal)).resolves.toEqual([]);
  });

  it("strips control and bidi characters from upstream labels", async () => {
    const fetch = vi.fn<FetchLike>().mockResolvedValue(
      json({
        results: [
          { name: "Del\u202Ehi\u0007", latitude: 1, longitude: 2, country: "\u200B" },
          { name: "\u202E", latitude: 3, longitude: 4 },
        ],
      }),
    );
    await expect(createAirDataClient({ fetch }).searchPlaces("Delhi", signal)).resolves.toEqual([
      { label: "Delhi", latitude: 1, longitude: 2 },
    ]);
  });

  it("drops results with coordinates outside the globe", async () => {
    const fetch = vi
      .fn<FetchLike>()
      .mockResolvedValue(json({ results: [{ name: "Nowhere", latitude: 91, longitude: 0 }] }));
    await expect(createAirDataClient({ fetch }).searchPlaces("Nowhere", signal)).resolves.toEqual(
      [],
    );
  });

  it("serves the same search, however it is typed, from the cache", async () => {
    const fetch = vi
      .fn<FetchLike>()
      .mockResolvedValue(json({ results: [{ name: "Delhi", latitude: 1, longitude: 2 }] }));
    const client = createAirDataClient({ fetch });
    await client.searchPlaces("Delhi", signal);
    const again = await client.searchPlaces("  ｄｅｌｈｉ ", signal);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(again).toEqual([{ label: "Delhi", latitude: 1, longitude: 2 }]);
  });
});

describe("snapshot", () => {
  it("fetches air and weather in parallel for rounded coordinates", async () => {
    const fetch = routedFetch();
    const snapshot = await createAirDataClient({ fetch, clock }).snapshot(
      { ...PLACE, latitude: 28.65195 },
      signal,
    );
    expect(fetch).toHaveBeenCalledTimes(2);
    for (const [url] of fetch.mock.calls) {
      const params = new URL(url).searchParams;
      expect(params.get("latitude")).toBe("28.65");
      expect(params.get("timezone")).toBe("auto");
    }
    expect(snapshot.current).toMatchObject({ usAqi: 200, windKmh: 2, boundaryLayerM: 150 });
    expect(snapshot.fetchedAt).toBe("2029-06-01T11:00:00.000Z");
  });

  it("serves repeat requests for the same area from the cache, with the caller's label", async () => {
    const fetch = routedFetch();
    const client = createAirDataClient({ fetch, clock });
    await client.snapshot(PLACE, signal);
    const again = await client.snapshot({ ...PLACE, label: "Home", latitude: 28.6501 }, signal);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(again.place.label).toBe("Home");
  });

  it("never echoes coordinates more precise than about 1 km", async () => {
    const snapshot = await createAirDataClient({ fetch: routedFetch(), clock }).snapshot(
      { label: "Home", latitude: 28.651_95, longitude: 77.231_49 },
      signal,
    );
    expect(snapshot.place).toEqual({ label: "Home", latitude: 28.65, longitude: 77.23 });
  });

  it("shares one upstream load between concurrent requests for the same area", async () => {
    const fetch = routedFetch();
    const client = createAirDataClient({ fetch, clock });
    const [first, second] = await Promise.all([
      client.snapshot(PLACE, signal),
      client.snapshot({ ...PLACE, label: "Home" }, signal),
    ]);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(first.current).toEqual(second.current);
    expect(second.place.label).toBe("Home");
  });

  it("keeps a shared load going for others when one caller gives up", async () => {
    const gate = Promise.withResolvers<undefined>();
    const fetch = vi.fn<FetchLike>(async (url) => {
      await gate.promise;
      return json(url.startsWith("https://air-quality-api") ? AIR_BODY : WEATHER_BODY);
    });
    const client = createAirDataClient({ fetch, clock });
    const controller = new AbortController();
    const leaving = client.snapshot(PLACE, controller.signal);
    const staying = client.snapshot(PLACE, signal);
    controller.abort();
    await expect(leaving).rejects.toMatchObject({ code: "timeout" });
    gate.resolve(undefined);
    await expect(staying).resolves.toMatchObject({ current: { usAqi: 200 } });
  });

  it("fails cleanly and caches nothing when one upstream call fails", async () => {
    const fetch = vi.fn<FetchLike>((url) =>
      Promise.resolve(url.startsWith("https://air-quality-api") ? json(AIR_BODY) : json({}, 404)),
    );
    const client = createAirDataClient({ fetch, clock });
    await expect(client.snapshot(PLACE, signal)).rejects.toMatchObject({
      code: "upstream",
      upstreamStatus: 404,
    });
    fetch.mockImplementation(routedFetch());
    await expect(client.snapshot(PLACE, signal)).resolves.toMatchObject({
      timezone: "Asia/Kolkata",
    });
    expect(fetch.mock.calls.map(([url]) => new URL(url).host)).toEqual([
      "air-quality-api.open-meteo.com",
      "api.open-meteo.com",
      "air-quality-api.open-meteo.com",
      "api.open-meteo.com",
    ]);
  });

  it("rejects a snapshot whose readings are out of range as malformed", async () => {
    const extreme = { ...AIR_BODY, current: { ...AIR_BODY.current, us_aqi: 5_000 } };
    const fetch = vi.fn<FetchLike>((url) =>
      Promise.resolve(json(url.startsWith("https://air-quality-api") ? extreme : WEATHER_BODY)),
    );
    await expect(
      createAirDataClient({ fetch, clock }).snapshot(PLACE, signal),
    ).rejects.toMatchObject({ code: "malformed" });
  });

  it("rejects a timezone that is not an IANA zone name", async () => {
    const odd = { ...AIR_BODY, timezone: "<script>" };
    const fetch = vi.fn<FetchLike>((url) =>
      Promise.resolve(json(url.startsWith("https://air-quality-api") ? odd : WEATHER_BODY)),
    );
    await expect(
      createAirDataClient({ fetch, clock }).snapshot(PLACE, signal),
    ).rejects.toMatchObject({ code: "malformed" });
  });
});
