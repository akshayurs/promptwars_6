import type { TRAVEL_MODES } from "@/lib/constants";

export type TravelMode = (typeof TRAVEL_MODES)[number];

export type EmissionFactor = {
  label: string;
  /** Tailpipe-plus-fuel CO2e per kilometre travelled by one person, in kilograms. */
  kgCo2ePerKm: number;
  source: string;
  /** Local exhaust (particles and NOx) where the vehicle is driven. */
  localExhaust: boolean;
};

const DESNZ = "UK DESNZ 2024 GHG conversion factors";

/** Approximate per-passenger factors; private vehicles assume the traveller drives alone. */
export const EMISSION_FACTORS: Record<TravelMode, EmissionFactor> = {
  walk: { label: "Walking", kgCo2ePerKm: 0, source: "No direct emissions", localExhaust: false },
  cycle: { label: "Cycling", kgCo2ePerKm: 0, source: "No direct emissions", localExhaust: false },
  bus: {
    label: "Bus",
    kgCo2ePerKm: 0.102,
    source: `${DESNZ}, average local bus per passenger-km`,
    localExhaust: true,
  },
  metro: {
    label: "Metro or tram",
    kgCo2ePerKm: 0.029,
    source: `${DESNZ}, light rail and tram per passenger-km`,
    localExhaust: false,
  },
  "auto-rickshaw": {
    label: "Auto-rickshaw (CNG)",
    kgCo2ePerKm: 0.108,
    source: "India GHG Programme 2015, CNG three-wheeler per vehicle-km",
    localExhaust: true,
  },
  "two-wheeler": {
    label: "Motorcycle or scooter",
    kgCo2ePerKm: 0.083,
    source: `${DESNZ}, small motorbike per vehicle-km`,
    localExhaust: true,
  },
  "car-petrol": {
    label: "Petrol car",
    kgCo2ePerKm: 0.164,
    source: `${DESNZ}, average petrol car per vehicle-km`,
    localExhaust: true,
  },
  "car-diesel": {
    label: "Diesel car",
    kgCo2ePerKm: 0.168,
    source: `${DESNZ}, average diesel car per vehicle-km`,
    localExhaust: true,
  },
  "car-electric": {
    label: "Electric car",
    kgCo2ePerKm: 0.107,
    source: "0.15 kWh/km at India's 0.71 kg CO2/kWh grid average (CEA)",
    localExhaust: false,
  },
};
