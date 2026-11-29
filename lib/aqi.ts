export type AqiLevel =
  "good" | "moderate" | "sensitive" | "unhealthy" | "very-unhealthy" | "hazardous";

export type AqiCategory = {
  level: AqiLevel;
  label: string;
  /** Upper bound of the band, inclusive. */
  max: number;
  /** Cautionary statement from the US EPA AQI guidance for this band. */
  guidance: string;
};

const HAZARDOUS: AqiCategory = {
  level: "hazardous",
  label: "Hazardous",
  max: Number.POSITIVE_INFINITY,
  guidance: "Everyone should avoid all physical activity outdoors and keep indoor air clean.",
};

/** US EPA Air Quality Index bands, lowest first. */
export const AQI_CATEGORIES: readonly AqiCategory[] = [
  {
    level: "good",
    label: "Good",
    max: 50,
    guidance: "Air quality is satisfactory; enjoy outdoor activities.",
  },
  {
    level: "moderate",
    label: "Moderate",
    max: 100,
    guidance: "Unusually sensitive people should consider limiting long or heavy outdoor exertion.",
  },
  {
    level: "sensitive",
    label: "Unhealthy for sensitive groups",
    max: 150,
    guidance:
      "Children, older adults and people with heart or lung disease should limit long or heavy outdoor exertion.",
  },
  {
    level: "unhealthy",
    label: "Unhealthy",
    max: 200,
    guidance:
      "Everyone should limit long or heavy outdoor exertion; sensitive groups should avoid it.",
  },
  {
    level: "very-unhealthy",
    label: "Very unhealthy",
    max: 300,
    guidance:
      "Everyone should avoid long or heavy outdoor exertion; sensitive groups stay indoors.",
  },
  HAZARDOUS,
];

/** The EPA band for a US AQI value; values above the scale are hazardous. */
export const aqiCategory = (usAqi: number): AqiCategory =>
  AQI_CATEGORIES.find((category) => Math.max(0, Math.round(usAqi)) <= category.max) ?? HAZARDOUS;
