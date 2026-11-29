/*
 * Runtime validation for upstream API responses. Only the fields AERIS reads are
 * declared; unknown fields are ignored. A response with the wrong shape throws,
 * and the calling route turns that into its normal "unavailable" response.
 */
import { z } from "zod";

const reading = z.number().nullish();
const series = z.array(z.number().nullable()).optional();

export const OpenMeteoAirSchema = z.object({
  utc_offset_seconds: z.number().optional(),
  current: z.object({
    time: z.string(),
    us_aqi: reading,
    pm10: reading,
    pm2_5: reading,
    carbon_monoxide: reading,
    nitrogen_dioxide: reading,
    sulphur_dioxide: reading,
    ozone: reading,
    ammonia: reading,
  }),
  hourly: z.object({
    time: z.array(z.string()),
    us_aqi: series,
    pm10: series,
    pm2_5: series,
    carbon_monoxide: series,
    nitrogen_dioxide: series,
    sulphur_dioxide: series,
    ozone: series,
    ammonia: series,
  }),
});

export const OpenMeteoWeatherSchema = z.object({
  current: z.object({
    temperature_2m: reading,
    relative_humidity_2m: reading,
    wind_speed_10m: reading,
    precipitation: reading,
    weather_code: reading,
  }),
  hourly: z.object({
    time: z.array(z.string()),
    temperature_2m: z.array(z.number().nullable()),
    precipitation: z.array(z.number().nullable()),
  }),
});

const waqiReading = z.object({ v: z.number() }).optional();

/* WAQI sends aqi as "-" when a station has no value. */
export const WaqiSchema = z.object({
  status: z.literal("ok"),
  data: z.object({
    aqi: z.union([z.number(), z.string()]),
    city: z.object({ name: z.string().optional() }).optional(),
    time: z.object({ iso: z.string().nullish() }).optional(),
    iaqi: z
      .object({
        pm25: waqiReading,
        pm10: waqiReading,
        no2: waqiReading,
        so2: waqiReading,
        o3: waqiReading,
        co: waqiReading,
      })
      .optional(),
  }),
});

export const GeocodeResultSchema = z.object({
  id: z.number(),
  name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  country: z.string().optional(),
  admin1: z.string().optional(),
  timezone: z.string().optional(),
});

export const GeocodeSchema = z.object({
  results: z.array(GeocodeResultSchema).optional(),
});

export const NominatimSchema = z.object({
  address: z
    .object({
      city: z.string().optional(),
      town: z.string().optional(),
      municipality: z.string().optional(),
      village: z.string().optional(),
      county: z.string().optional(),
      country: z.string().optional(),
    })
    .optional(),
});

/* Rows are validated one at a time so one bad station does not drop the map. */
export const OpenAqSchema = z.object({
  results: z.array(z.unknown()).optional(),
});

export const OpenAqRowSchema = z.object({
  locationsId: z.number(),
  value: z.number().min(0),
  datetime: z.object({ utc: z.string() }),
  coordinates: z.object({ latitude: z.number(), longitude: z.number() }),
});
