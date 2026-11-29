import type { AQICategory } from "@/lib/types";

export function usEpaCategory(aqi: number): AQICategory {
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Moderate";
  if (aqi <= 150) return "Unhealthy for Sensitive Groups";
  if (aqi <= 200) return "Unhealthy";
  if (aqi <= 300) return "Very Unhealthy";
  if (aqi <= 500) return "Hazardous";
  return "500+";
}

export function categoryMeaning(category: AQICategory): string {
  switch (category) {
    case "Good":
      return "Air quality is generally satisfactory.";
    case "Moderate":
      return "Air quality is acceptable, but unusually sensitive people may notice effects.";
    case "Unhealthy for Sensitive Groups":
      return "Sensitive groups may experience health effects; reduce prolonged or heavy outdoor exertion.";
    case "Unhealthy":
      return "Everyone may begin to experience health effects; reduce outdoor exposure.";
    case "Very Unhealthy":
      return "Health alert: the risk of health effects is increased for everyone.";
    case "Hazardous":
      return "Health emergency conditions; everyone is more likely to be affected.";
    case "500+":
      return "AQI is above the standard display range and represents an extreme pollution event.";
  }
}

export function exerciseDiscouraged(category: AQICategory | null): boolean {
  return (
    !!category &&
    [
      "Unhealthy for Sensitive Groups",
      "Unhealthy",
      "Very Unhealthy",
      "Hazardous",
      "500+",
    ].includes(category)
  );
}
