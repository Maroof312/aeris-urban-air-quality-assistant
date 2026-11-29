import { afterEach, describe, expect, it, vi } from "vitest";
import { getOpenMeteoAQI } from "./open-meteo";
import { getWaqiAQI } from "./waqi";

function respondWith(body: unknown) {
  vi.stubGlobal(
    "fetch",
    async () => new Response(JSON.stringify(body), { status: 200 }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Open-Meteo normalisation", () => {
  const time = [
    "2026-11-29T12:00",
    "2026-11-29T13:00",
    "2026-11-29T14:00",
    "2026-11-29T15:00",
  ];
  const body = {
    utc_offset_seconds: 19800,
    current: { time: "2026-11-29T14:00", us_aqi: 120.4, pm2_5: 40 },
    hourly: { time, us_aqi: [100, 110, null, 130], pm2_5: [1, null, 3, 4] },
  };

  it("splits past from forecast and keeps missing hours aligned", async () => {
    respondWith(body);
    const result = await getOpenMeteoAQI(28.6, 77.2, "Delhi");
    expect(result.recentPollutants?.pm2_5).toEqual([1, null, 3]);
    expect(result.forecast).toEqual([
      { time: time[2], usAqi: null },
      { time: time[3], usAqi: 130 },
    ]);
    expect(result.value).toBe(120);
    expect(result.pollutants.pm10.reported).toBe(false);
  });

  it("rejects a malformed response", async () => {
    respondWith({ current: { time: 5 }, hourly: {} });
    await expect(getOpenMeteoAQI(0, 0, "x")).rejects.toThrow();
  });
});

describe("WAQI normalisation", () => {
  it("labels pollutant figures as sub-indices", async () => {
    vi.stubEnv("WAQI_API_TOKEN", "test-token");
    respondWith({ status: "ok", data: { aqi: 68, iaqi: { pm25: { v: 68 } } } });
    const result = await getWaqiAQI(0, 0, "x");
    expect(result?.pollutants.pm2_5).toMatchObject({
      value: 68,
      unit: "AQI sub-index",
    });
    expect(result?.pollutants.pm10.reported).toBe(false);
  });

  it.each([
    { status: "ok", data: { aqi: "-" } },
    { status: "error", data: "Invalid key" },
    { status: "ok", data: { aqi: 50, iaqi: { pm25: { v: "bad" } } } },
  ])("returns null so the caller can fall back", async (body) => {
    vi.stubEnv("WAQI_API_TOKEN", "test-token");
    respondWith(body);
    expect(await getWaqiAQI(0, 0, "x")).toBeNull();
  });
});
