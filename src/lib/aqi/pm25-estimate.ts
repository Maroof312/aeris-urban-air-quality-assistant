/*
 * Display-only estimate for OpenAQ map markers, which report PM2.5 but no AQI.
 * It uses a single latest reading, not the 24-hour or NowCast average, so it is
 * not an official AQI and must always be labelled as an estimate.
 * TODO-VERIFY breakpoints against the current US EPA AQI technical document.
 */
export function estimateUsAqiFromPm25(pm25: number): {
  aqi: number;
  category: string;
} {
  /*
   * US EPA PM2.5 AQI breakpoints.
   *
   * Concentration is truncated to
   * one decimal place before interpolation.
   */
  const concentration = Math.floor(pm25 * 10) / 10;

  const breakpoints = [
    {
      cLow: 0,
      cHigh: 9.0,
      aqiLow: 0,
      aqiHigh: 50,
      category: "Good",
    },
    {
      cLow: 9.1,
      cHigh: 35.4,
      aqiLow: 51,
      aqiHigh: 100,
      category: "Moderate",
    },
    {
      cLow: 35.5,
      cHigh: 55.4,
      aqiLow: 101,
      aqiHigh: 150,
      category: "Unhealthy for Sensitive Groups",
    },
    {
      cLow: 55.5,
      cHigh: 125.4,
      aqiLow: 151,
      aqiHigh: 200,
      category: "Unhealthy",
    },
    {
      cLow: 125.5,
      cHigh: 225.4,
      aqiLow: 201,
      aqiHigh: 300,
      category: "Very Unhealthy",
    },
    {
      cLow: 225.5,
      cHigh: 325.4,
      aqiLow: 301,
      aqiHigh: 500,
      category: "Hazardous",
    },
  ];

  if (concentration <= 0) {
    return {
      aqi: 0,
      category: "Good",
    };
  }

  for (const breakpoint of breakpoints) {
    if (concentration >= breakpoint.cLow && concentration <= breakpoint.cHigh) {
      const aqi = Math.round(
        ((breakpoint.aqiHigh - breakpoint.aqiLow) /
          (breakpoint.cHigh - breakpoint.cLow)) *
          (concentration - breakpoint.cLow) +
          breakpoint.aqiLow,
      );

      return {
        aqi,
        category: breakpoint.category,
      };
    }
  }

  return {
    aqi: 500,
    category: "Hazardous",
  };
}
