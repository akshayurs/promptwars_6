import type { TRAVEL_MODES } from "@/lib/constants";

export type TravelMode = (typeof TRAVEL_MODES)[number];

export type EmissionFactor = {
  label: string;
  /** Tailpipe-plus-fuel CO2e per kilometre, in kilograms, for one vehicle or one passenger. */
  kgCo2ePerKm: number;
  /** Whether the factor counts a whole vehicle (shared by everyone in it) or each passenger. */
  per: "vehicle" | "passenger";
  source: string;
  /** Local exhaust (particles and NOx) where the vehicle is driven. */
  localExhaust: boolean;
};

const DESNZ = "UK DESNZ 2024 GHG conversion factors";

/** Approximate factors: private vehicles per vehicle-km, shared transport per passenger-km. */
export const EMISSION_FACTORS: Record<TravelMode, EmissionFactor> = {
  walk: {
    label: "Walking",
    kgCo2ePerKm: 0,
    per: "passenger",
    source: "No direct emissions",
    localExhaust: false,
  },
  cycle: {
    label: "Cycling",
    kgCo2ePerKm: 0,
    per: "passenger",
    source: "No direct emissions",
    localExhaust: false,
  },
  bus: {
    label: "Bus",
    kgCo2ePerKm: 0.102,
    per: "passenger",
    source: `${DESNZ}, average local bus per passenger-km`,
    localExhaust: true,
  },
  metro: {
    label: "Metro or tram",
    kgCo2ePerKm: 0.029,
    per: "passenger",
    source: `${DESNZ}, light rail and tram per passenger-km`,
    localExhaust: false,
  },
  "auto-rickshaw": {
    label: "Auto-rickshaw (CNG)",
    kgCo2ePerKm: 0.108,
    per: "vehicle",
    source: "India GHG Programme 2015, CNG three-wheeler per vehicle-km",
    localExhaust: true,
  },
  "two-wheeler": {
    label: "Motorcycle or scooter",
    kgCo2ePerKm: 0.083,
    per: "vehicle",
    source: `${DESNZ}, small motorbike per vehicle-km`,
    localExhaust: true,
  },
  "car-petrol": {
    label: "Petrol car",
    kgCo2ePerKm: 0.164,
    per: "vehicle",
    source: `${DESNZ}, average petrol car per vehicle-km`,
    localExhaust: true,
  },
  "car-diesel": {
    label: "Diesel car",
    kgCo2ePerKm: 0.168,
    per: "vehicle",
    source: `${DESNZ}, average diesel car per vehicle-km`,
    localExhaust: true,
  },
  "car-electric": {
    label: "Electric car",
    kgCo2ePerKm: 0.107,
    per: "vehicle",
    source: "0.15 kWh/km at India's 0.71 kg CO2/kWh grid average (CEA)",
    localExhaust: false,
  },
};
