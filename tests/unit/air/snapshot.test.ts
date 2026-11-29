import { describe, expect, it } from "vitest";

import type { AirQualityResponse, WeatherResponse } from "@/lib/air/openMeteoSchemas";
import { buildSnapshot } from "@/lib/air/snapshot";
import { AirSnapshotSchema } from "@/lib/schema/air";

import { PLACE } from "../../fixtures";

const times = Array.from({ length: 48 }, (_, index) => {
  const day = index < 24 ? "2029-06-01" : "2029-06-02";
  return `${day}T${String(index % 24).padStart(2, "0")}:00`;
});

const air = (overrides: Partial<AirQualityResponse> = {}): AirQualityResponse => ({
  timezone: "Asia/Kolkata",
  current: {
    time: "2029-06-01T16:30",
    us_aqi: 227.6,
    pm2_5: 87.34,
    pm10: 89.21,
    nitrogen_dioxide: 63.64,
    ozone: 127,
    carbon_monoxide: 1050,
  },
  hourly: {
    time: times,
    pm2_5: times.map((_, index) => (index === 18 ? null : index + 0.04)),
    us_aqi: times.map(() => null),
  },
  ...overrides,
});

const weather: WeatherResponse = {
  current: { temperature_2m: 12.46, wind_speed_10m: 3.1, relative_humidity_2m: null },
  hourly: {
    time: times,
    wind_speed_10m: times.map(() => 4),
    boundary_layer_height: times.map((_, index) => index * 10),
  },
};

const fetchedAt = new Date("2029-06-01T11:00:00Z");

describe("buildSnapshot", () => {
  it("joins current air and weather, rounding readings", () => {
    const snapshot = buildSnapshot({ place: PLACE, air: air(), weather, fetchedAt });
    expect(AirSnapshotSchema.parse(snapshot)).toEqual(snapshot);
    expect(snapshot.current).toEqual({
      time: "2029-06-01T16:30",
      usAqi: 228,
      pm25: 87.3,
      pm10: 89.2,
      no2: 63.6,
      o3: 127,
      co: 1050,
      temperatureC: 12.5,
      windKmh: 3.1,
      humidity: null,
      boundaryLayerM: 160,
    });
    expect(snapshot.fetchedAt).toBe("2029-06-01T11:00:00.000Z");
  });

  it("keeps the next 24 forecast hours from the current hour, skipping missing readings", () => {
    const { hourly } = buildSnapshot({ place: PLACE, air: air(), weather, fetchedAt });
    expect(hourly[0]).toEqual({ time: "2029-06-01T16:00", pm25: 16, usAqi: null, windKmh: 4 });
    expect(hourly.some((point) => point.time === "2029-06-01T18:00")).toBe(false);
    expect(hourly).toHaveLength(23);
    expect(hourly.at(-1)?.time).toBe("2029-06-02T15:00");
  });

  it("starts at the first hour when the current hour is not in the forecast", () => {
    const shifted = air({ current: { ...air().current, time: "2029-07-01T10:00" } });
    const { hourly, current } = buildSnapshot({ place: PLACE, air: shifted, weather, fetchedAt });
    expect(hourly[0]?.time).toBe("2029-06-01T00:00");
    expect(current.boundaryLayerM).toBeNull();
  });

  it("treats weather series shorter than their timestamps as unknown", () => {
    const short: WeatherResponse = {
      ...weather,
      hourly: { ...weather.hourly, wind_speed_10m: [], boundary_layer_height: [] },
    };
    const snapshot = buildSnapshot({ place: PLACE, air: air(), weather: short, fetchedAt });
    expect(snapshot.current.boundaryLayerM).toBeNull();
    expect(snapshot.hourly[0]?.windKmh).toBeNull();
  });

  it("leaves wind unknown for hours the weather forecast does not cover", () => {
    const sparse: WeatherResponse = {
      ...weather,
      hourly: { time: [], wind_speed_10m: [], boundary_layer_height: [] },
    };
    const { hourly } = buildSnapshot({
      place: PLACE,
      air: air({ hourly: { ...air().hourly, us_aqi: times.map(() => 151.2) } }),
      weather: sparse,
      fetchedAt,
    });
    expect(hourly[0]).toMatchObject({ windKmh: null, usAqi: 151.2 });
  });
});
