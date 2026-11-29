import { describe, expect, it } from "vitest";

import { createCapacity, createDailyQuota, createModelGate } from "@/lib/api/capacity";
import { API, DAY_MS, SECOND_MS } from "@/lib/constants";
import { UpstreamError } from "@/lib/upstream";

type Admission = ReturnType<ReturnType<typeof createCapacity>["admit"]>;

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

  it("counts the day on the real clock by default", () => {
    const capacity = createCapacity({ maxConcurrent: 5, dailyBudget: 1 });
    capacity.admit();
    const seconds = Math.ceil((DAY_MS - (Date.now() % DAY_MS)) / SECOND_MS);
    const refused = capacity.admit();
    expect(refused).toMatchObject({ rejection: { reason: "budget_exhausted" } });
    const retryAfter = Number(
      "rejection" in refused ? refused.rejection.headers?.["Retry-After"] : 0,
    );
    expect(Math.abs(retryAfter - seconds)).toBeLessThanOrEqual(1);
  });
});

const refusal = (action: () => unknown): UpstreamError => {
  try {
    action();
  } catch (error) {
    if (error instanceof UpstreamError) {
      return error;
    }
  }
  throw new Error("expected a busy refusal");
};

describe("createModelGate", () => {
  it("refuses a generation beyond the concurrent cap as busy with the default pause", () => {
    const gate = createModelGate({ maxConcurrent: 1, dailyBudget: 10, now: () => NOON });
    gate.enter();
    expect(
      refusal(() => {
        gate.enter();
      }),
    ).toMatchObject({
      code: "busy",
      retryAfterMs: API.busyRetryAfterSeconds * SECOND_MS,
    });
  });

  it("frees the slot once released, and only once", () => {
    const gate = createModelGate({ maxConcurrent: 1, dailyBudget: 10, now: () => NOON });
    const release = gate.enter();
    release();
    release();
    gate.enter();
    expect(() => {
      gate.enter();
    }).toThrow(UpstreamError);
  });

  it("charges every model call and refuses once the day's budget is spent", () => {
    const gate = createModelGate({ maxConcurrent: 1, dailyBudget: 2, now: () => NOON });
    gate.charge();
    gate.charge();
    expect(
      refusal(() => {
        gate.charge();
      }),
    ).toMatchObject({
      code: "busy",
      retryAfterMs: 12 * 60 * 60 * SECOND_MS,
    });
  });

  it("restores the budget at the next UTC day", () => {
    let time = NOON;
    const gate = createModelGate({ maxConcurrent: 1, dailyBudget: 1, now: () => time });
    gate.charge();
    time += DAY_MS / 2;
    expect(() => {
      gate.charge();
    }).not.toThrow();
  });

  it("counts the day on the real clock by default", () => {
    const gate = createModelGate({ maxConcurrent: 1, dailyBudget: 0 });
    const refused = refusal(() => {
      gate.charge();
    });
    expect(refused.retryAfterMs).toBeLessThanOrEqual(DAY_MS);
  });
});

describe("createDailyQuota", () => {
  it("allows each client its daily requests, then refuses with 429 until the next UTC day", () => {
    const quota = createDailyQuota({ perKey: 2, maxKeys: 10, now: () => NOON });
    expect(quota.consume("a")).toBeUndefined();
    expect(quota.consume("a")).toBeUndefined();
    expect(quota.consume("a")).toMatchObject({
      status: 429,
      reason: "daily_quota_exhausted",
      headers: { "Retry-After": String(12 * 60 * 60) },
    });
  });

  it("counts clients separately", () => {
    const quota = createDailyQuota({ perKey: 1, maxKeys: 10, now: () => NOON });
    quota.consume("a");
    expect(quota.consume("b")).toBeUndefined();
  });

  it("starts a fresh count at the next UTC day", () => {
    let time = NOON;
    const quota = createDailyQuota({ perKey: 1, maxKeys: 10, now: () => time });
    quota.consume("a");
    time += DAY_MS / 2;
    expect(quota.consume("a")).toBeUndefined();
  });

  it("forgets the least recently seen client beyond its key cap", () => {
    const quota = createDailyQuota({ perKey: 1, maxKeys: 2, now: () => NOON });
    quota.consume("a");
    quota.consume("b");
    quota.consume("c");
    expect(quota.consume("a")).toBeUndefined();
    expect(quota.consume("c")).toMatchObject({ status: 429 });
  });

  it("counts the day on the real clock by default", () => {
    const quota = createDailyQuota({ perKey: 0, maxKeys: 1 });
    expect(Number(quota.consume("a")?.headers?.["Retry-After"])).toBeLessThanOrEqual(DAY_MS);
  });
});
