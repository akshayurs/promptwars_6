import { z } from "zod";

import {
  COMMUTE_MODES,
  COOKING_FUELS,
  EXERCISE_TIMES,
  HEATING_SOURCES,
  HOME_TYPES,
  LIMITS,
} from "@/lib/constants";
import { PlaceSchema } from "@/lib/schema/air";
import { userNotes } from "@/lib/schema/text";

const NUMBER_REQUIRED = { error: "Enter a number" };

const count = (max: number, min = 0): z.ZodNumber =>
  z
    .number(NUMBER_REQUIRED)
    .int("Use a whole number")
    .min(min, `Enter ${String(min)} or more`)
    .max(max, `Enter ${String(max)} or fewer`);

const distance = (max: number): z.ZodNumber =>
  z
    .number(NUMBER_REQUIRED)
    .min(0, "Distance cannot be negative")
    .max(max, `Enter ${String(max)} km or less`);

const HouseholdSchema = z
  .object({
    adults: count(LIMITS.maxPeoplePerGroup),
    children: count(LIMITS.maxPeoplePerGroup).describe("Children under 12"),
    olderAdults: count(LIMITS.maxPeoplePerGroup).describe("Adults aged 65 or over"),
    pregnant: count(LIMITS.maxPregnant),
    respiratory: count(LIMITS.maxPeoplePerGroup).describe(
      "People with asthma, COPD or heart conditions",
    ),
    pets: z.boolean(),
  })
  .strict()
  .refine((household) => household.adults + household.children + household.olderAdults > 0, {
    message: "Add at least one person to your household",
    path: ["adults"],
  });

const HomeSchema = z
  .object({
    type: z.enum(HOME_TYPES),
    rooms: count(LIMITS.maxRooms, 1),
    purifiers: count(LIMITS.maxPurifiers),
    heating: z.enum(HEATING_SOURCES),
    cookingFuel: z.enum(COOKING_FUELS),
  })
  .strict();

const TravelSchema = z
  .object({
    commuteMode: z.enum(COMMUTE_MODES),
    commuteKm: distance(LIMITS.maxCommuteKm).describe("One-way distance"),
    commuteDays: count(LIMITS.daysPerWeek),
    schoolRunMode: z.enum(COMMUTE_MODES),
    schoolRunKm: distance(LIMITS.maxSchoolRunKm).describe("One-way distance"),
    exerciseTime: z.enum(EXERCISE_TIMES),
  })
  .strict()
  .superRefine((travel, context) => {
    if (travel.commuteMode !== "none" && travel.commuteKm === 0) {
      context.addIssue({
        code: "custom",
        path: ["commuteKm"],
        message: "Enter the one-way distance",
      });
    }
    if (travel.commuteMode !== "none" && travel.commuteDays === 0) {
      context.addIssue({
        code: "custom",
        path: ["commuteDays"],
        message: "Enter how many days a week",
      });
    }
    if (travel.schoolRunMode !== "none" && travel.schoolRunKm === 0) {
      context.addIssue({
        code: "custom",
        path: ["schoolRunKm"],
        message: "Enter the one-way distance",
      });
    }
  });

export const IntakeSchema = z
  .object({
    place: PlaceSchema,
    household: HouseholdSchema,
    home: HomeSchema,
    travel: TravelSchema,
    notes: userNotes(LIMITS.notesText),
  })
  .strict();

export type Household = z.infer<typeof HouseholdSchema>;
export type Intake = z.infer<typeof IntakeSchema>;
