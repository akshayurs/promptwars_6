import { z } from "zod";

import { truncateAtWord } from "@/lib/text";

type Bounds = { min: number; max: number };
type TextFactory = (max: number) => z.ZodType<string>;
type ListFactory = <T extends z.ZodType>(item: T, bounds: Bounds) => z.ZodType<Array<z.output<T>>>;
type NumberFactory = (bounds: Bounds) => z.ZodType<number>;
type TimeFactory = () => z.ZodType<string>;

/** How plan text, lists, numbers and times are validated: exactly, or coerced to fit model output. */
export type PlanFactories = {
  text: TextFactory;
  list: ListFactory;
  number: NumberFactory;
  time: TimeFactory;
};

const CLOCK_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/u;

/** Enforces every limit exactly; the basis for stored plans and the model's response schema. */
export const strictPlanFactories: PlanFactories = {
  text: (max) => z.string().trim().min(1).max(max),
  list: (item, { min, max }) => z.array(item).min(min).max(max),
  number: ({ min, max }) => z.number().min(min).max(max),
  time: () => z.string().regex(CLOCK_TIME),
};

// Descriptions are the only way limits reach the model: Gemini cannot serve length/count keywords.
export const describedPlanFactories: PlanFactories = {
  text: (max) => strictPlanFactories.text(max).describe(`Plain text, under ${max} characters`),
  list: (item, bounds) =>
    strictPlanFactories.list(item, bounds).describe(`${bounds.min} to ${bounds.max} items`),
  number: (bounds) =>
    strictPlanFactories.number(bounds).describe(`Between ${bounds.min} and ${bounds.max}`),
  time: () => z.string().describe("24-hour HH:MM"),
};

const LOOSE_TIME = /^(?:[01]?\d|2[0-3]):[0-5]\d$/u;

// Model output is coerced to fit rather than rejected; minimum constraints still apply.
export const lenientPlanFactories: PlanFactories = {
  text: (max) =>
    z
      .string()
      .trim()
      .min(1)
      .transform((value) => truncateAtWord(value, max)),
  list: (item, { min, max }) =>
    z
      .array(item)
      .min(min)
      .transform((values) => values.slice(0, max)),
  number: ({ min, max }) => z.number().transform((value) => Math.min(max, Math.max(min, value))),
  time: () =>
    z
      .string()
      .trim()
      .regex(LOOSE_TIME)
      .transform((value) => value.padStart("HH:MM".length, "0")),
};
