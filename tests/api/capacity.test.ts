import { describe, expect, it } from "vitest";

import { createCapacity, type Admission } from "@/lib/api/capacity";
import { API, DAY_MS } from "@/lib/constants";

const NOON = Date.UTC(2029, 5, 1, 12);

const setup = (maxConcurrent: number, dailyBudget: number) => {
  let time = NOON;
  const capacity = createCapacity({ maxConcurrent, dailyBudget, now: () => time });
  return {
    admit: (): Admission => capacity.admit(),
    advance: (ms: number) => {
      time += ms;
    },
  };
};

const release = (admission: Admission): void => {
  if (!("release" in admission)) {
    throw new Error("expected an admission");
  }
  admission.release();
};

describe("createCapacity", () => {
  it("admits work up to the concurrent cap", () => {
    const { admit } = setup(2, 10);
    expect(admit()).toHaveProperty("release");
    expect(admit()).toHaveProperty("release");
    expect(admit()).toMatchObject({
      rejection: {
        status: 503,
        reason: "at_capacity",
        headers: { "Retry-After": String(API.busyRetryAfterSeconds) },
      },
    });
  });

  it("frees a slot once released, and only once", () => {
    const { admit } = setup(1, 10);
    const first = admit();
    release(first);
    release(first);
    const second = admit();
    expect(second).toHaveProperty("release");
    expect(admit()).toHaveProperty("rejection");
  });

  it("does not spend budget on work turned away at the concurrent cap", () => {
    const { admit } = setup(1, 2);
    const first = admit();
    expect(admit()).toMatchObject({ rejection: { reason: "at_capacity" } });
    release(first);
    expect(admit()).toHaveProperty("release");
  });

  it("refuses work once the day's budget is spent until the next UTC day", () => {
    const { admit } = setup(5, 1);
    release(admit());
    expect(admit()).toMatchObject({
      rejection: {
        status: 503,
        reason: "budget_exhausted",
        headers: { "Retry-After": String(12 * 60 * 60) },
      },
    });
  });

  it("restores the budget at the next UTC day", () => {
    const { admit, advance } = setup(5, 1);
    release(admit());
    advance(DAY_MS / 2);
    expect(admit()).toHaveProperty("release");
  });

  it("turns work off entirely with a zero budget", () => {
    expect(setup(5, 0).admit()).toMatchObject({ rejection: { reason: "budget_exhausted" } });
  });

  it("uses the real clock by default", () => {
    expect(createCapacity({ maxConcurrent: 1, dailyBudget: 1 }).admit()).toHaveProperty("release");
  });
});
