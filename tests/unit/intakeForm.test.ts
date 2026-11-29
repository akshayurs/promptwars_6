import { describe, expect, it } from "vitest";

import { fieldId, INITIAL_VALUES, validateIntake, type IntakeFormValues } from "@/lib/intakeForm";

import { PLACE } from "../fixtures";

const values = (overrides: Partial<IntakeFormValues> = {}): IntakeFormValues => ({
  ...INITIAL_VALUES,
  place: PLACE,
  ...overrides,
});

describe("validateIntake", () => {
  it("asks for a place first", () => {
    expect(validateIntake(INITIAL_VALUES)).toEqual({
      ok: false,
      errors: { place: "Choose your town or use your current location" },
    });
  });

  it("converts text to numbers and zeroes trips set to none", () => {
    const result = validateIntake(values({ commuteKm: "abc", commuteDays: "9", schoolRunKm: "" }));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.intake.travel).toMatchObject({ commuteKm: 0, commuteDays: 0, schoolRunKm: 0 });
      expect(result.intake.household.adults).toBe(1);
    }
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
      }),
    );
    expect(result).toEqual({
      ok: false,
      errors: {
        "household.adults": "Enter a number",
        "home.rooms": "Enter 1 or more",
        "travel.commuteKm": "Enter the one-way distance",
      },
    });
  });

  it("maps paths to control ids", () => {
    expect(fieldId("household.adults")).toBe("intake-household-adults");
    expect(fieldId("place")).toBe("intake-place");
  });
});
