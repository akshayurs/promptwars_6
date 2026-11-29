import { LIMITS } from "@/lib/constants";

const SCALE = 10 ** LIMITS.coordinateDecimals;

/** Rounds a coordinate to about one kilometre, so precise locations never leave the browser. */
export const roundCoordinate = (value: number): number => Math.round(value * SCALE) / SCALE;
