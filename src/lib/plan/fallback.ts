import type { NormalizedAQI } from "@/lib/types";
import type { Plan } from "./schema";

export function fallbackPlan(aqi: NormalizedAQI, indoor = false): Plan {
  const severe =
    !!aqi.category &&
    ["Unhealthy", "Very Unhealthy", "Hazardous", "500+"].includes(aqi.category);
  if (indoor)
    return {
      summary:
        "Rule-based plan (AI unavailable): reduce indoor particle sources while outdoor air is polluted.",
      items: [
        {
          title: "Run the kitchen exhaust",
          when: "During cooking",
          action:
            "Use a properly vented kitchen exhaust hood whenever cooking and keep it running after cooking.",
          why: "Cooking can raise indoor particulate matter.",
          impact: {
            kind: "indoor",
            explanation:
              "Removes or dilutes particles generated at the cooking source.",
          },
        },
        {
          title: "Avoid indoor combustion",
          when: "Today",
          action:
            "Avoid incense, candles, mosquito coils, smoking and other avoidable combustion indoors.",
          why: "Combustion creates fine particles and gases indoors.",
          impact: {
            kind: "indoor",
            explanation:
              "Prevents adding pollution directly to the indoor air.",
          },
        },
        {
          title: "Keep dusty work controlled",
          when: "Cleaning",
          action:
            "Prefer damp dusting and avoid vigorous dry sweeping when possible.",
          why: "Dry disturbance can resuspend particles.",
          impact: {
            kind: "indoor",
            explanation: "Reduces particle resuspension.",
          },
        },
      ],
    };
  return {
    summary:
      "Rule-based plan (AI unavailable): reduce exposure and avoid unnecessary emissions.",
    items: [
      {
        title: "Prefer lower-emission travel",
        when: "Commute",
        action:
          "Use public transport, carpooling, or combine trips when practical.",
        why: "Fewer individual vehicle trips can reduce personal exposure and transport emissions.",
        impact: {
          kind: "emissions",
          explanation:
            "Shifts or removes some vehicle travel rather than changing measured city AQI immediately.",
        },
      },
      {
        title: severe
          ? "Avoid strenuous outdoor exercise"
          : "Choose lighter activity if sensitive",
        when: "Today",
        action: severe
          ? "Move strenuous exercise indoors until conditions improve."
          : "Sensitive people should keep prolonged heavy exertion limited when pollution rises.",
        why: "Heavy breathing increases the amount of polluted air inhaled.",
        impact: {
          kind: "exposure",
          explanation:
            "Reducing exertion and time outdoors can reduce inhaled pollutant dose.",
        },
      },
      {
        title: "Check AQI before leaving",
        when: "Before trips",
        action:
          "Recheck the latest AQI and its measurement time before making an outdoor plan.",
        why: "Air quality can change during the day.",
        impact: {
          kind: "exposure",
          explanation:
            "Uses fresher information to avoid unnecessary exposure.",
        },
      },
    ],
  };
}
