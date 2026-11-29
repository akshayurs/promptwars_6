import { describe, expect, it } from "vitest";

import {
  fieldId,
  INITIAL_VALUES,
  validateIntake,
  valuesFromIntake,
  type IntakeFormValues,
} from "@/lib/intakeForm";

import { makeIntake, PLACE } from "../fixtures";

const values = (overrides: Partial<IntakeFormValues> = {}): IntakeFormValues => ({
  ...INITIAL_VALUES,
  place: PLACE,
  ...overrides,
});

describe("validateIntake", () => {
  it("asks for a place when everything else is valid", () => {
    expect(validateIntake(INITIAL_VALUES)).toEqual({
      ok: false,
      errors: { place: "Choose your town or use your current location" },
    });
  });

  it("reports a missing place together with every other problem in one pass", () => {
    expect(validateIntake({ ...INITIAL_VALUES, adults: "", rooms: "0" })).toEqual({
      ok: false,
      errors: {
        place: "Choose your town or use your current location",
        "household.adults": "Enter a number",
        "home.rooms": "Enter 1 or more",
      },
    });
  });

  it("converts text to numbers and zeroes trips set to none", () => {
    expect(
      validateIntake(values({ commuteKm: "abc", commuteDays: "9", schoolRunKm: "" })),
    ).toMatchObject({
      ok: true,
      intake: {
        travel: { commuteKm: 0, commuteDays: 0, schoolRunKm: 0 },
        household: { adults: 1 },
      },
    });
  });

  it("keys the first error per field path", () => {
    const result = validateIntake(
      values({
        adults: "",
        rooms: "0",
        commuteMode: "bus",
        commuteKm: "0",
        commuteDays: "3",
        schoolRunMode: "walk",
        schoolRunKm: "1.5",
        schoolRunDays: "5",
      }),
    );
    expect(result).toEqual({
      ok: false,
      errors: {
        "household.adults": "Enter a number",
        "home.rooms": "Enter 1 or more",
        "travel.commuteKm": "Enter your commute distance, one way",
      },
    });
  });

  it("maps paths to control ids", () => {
    expect(fieldId("household.adults")).toBe("intake-household-adults");
    expect(fieldId("place")).toBe("intake-place");
  });
});

describe("valuesFromIntake", () => {
  it("fills the form from a saved intake so it validates back to the same intake", () => {
    const intake = makeIntake();
    const values = valuesFromIntake(intake);
    expect(values).toMatchObject({ adults: "2", schoolRunDays: "5", commuteMode: "car-petrol" });
    expect(validateIntake(values)).toEqual({ ok: true, intake });
  });
});
