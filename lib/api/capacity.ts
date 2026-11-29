import "server-only";

import { API, DAY_MS, SECOND_MS } from "@/lib/constants";
import type { ModelGate } from "@/lib/gemini";
import { UpstreamError } from "@/lib/upstream";

import { unavailable } from "./rejections";
import type { Rejection } from "./responses";

type Admission = { release: () => void } | { rejection: Rejection };

/** Process-wide admission for a route, shared by every client. */
export type Capacity = { admit(): Admission };

type Now = () => number;

export type CapacityOptions = {
  maxConcurrent: number;
  /** Admissions per UTC day; 0 turns the work off. */
  dailyBudget: number;
  now?: Now;
};

const BUSY = "The planner is busy right now. Please try again in a moment.";
const SPENT = "The planner has reached today's limit. Please try again tomorrow.";

const secondsUntilNextUtcDay = (at: number): number =>
  Math.ceil((DAY_MS - (at % DAY_MS)) / SECOND_MS);

type DayCounter = { used: number; day: number };

// Starts a fresh count when the UTC day has changed since the last use.
const today = (counter: DayCounter, at: number): DayCounter => {
  const day = Math.floor(at / DAY_MS);
  return day === counter.day ? counter : { used: 0, day };
};

/** A slot counter whose release only ever frees the slot it took. */
const createSlots = (max: number) => {
  let running = 0;
  return {
    full: (): boolean => running >= max,
    take: (): (() => void) => {
      running += 1;
      let released = false;
      return () => {
        if (!released) {
          released = true;
          running -= 1;
        }
      };
    },
  };
};

/** Caps concurrent requests and requests per UTC day across all clients of a route. */
export const createCapacity = ({
  maxConcurrent,
  dailyBudget,
  now = Date.now,
}: CapacityOptions): Capacity => {
  const slots = createSlots(maxConcurrent);
  let counter: DayCounter = { used: 0, day: Number.NaN };
  return {
    admit(): Admission {
      const at = now();
      counter = today(counter, at);
      if (counter.used >= dailyBudget) {
        return { rejection: unavailable("budget_exhausted", SPENT, secondsUntilNextUtcDay(at)) };
      }
      if (slots.full()) {
        return { rejection: unavailable("at_capacity", BUSY, API.busyRetryAfterSeconds) };
      }
      counter = { ...counter, used: counter.used + 1 };
      return { release: slots.take() };
    },
  };
};

/**
 * Process-wide guard around model calls: a cap on generations running at once and a daily budget
 * charged per model call, retries included. Refusals are busy upstream failures with a retry hint.
 */
export const createModelGate = ({
  maxConcurrent,
  dailyBudget,
  now = Date.now,
}: CapacityOptions): ModelGate => {
  const slots = createSlots(maxConcurrent);
  let counter: DayCounter = { used: 0, day: Number.NaN };
  return {
    enter(): () => void {
      if (slots.full()) {
        throw new UpstreamError("busy", BUSY, {
          retryAfterMs: API.busyRetryAfterSeconds * SECOND_MS,
        });
      }
      return slots.take();
    },
    charge(): void {
      const at = now();
      counter = today(counter, at);
      if (counter.used >= dailyBudget) {
        throw new UpstreamError("busy", SPENT, {
          retryAfterMs: secondsUntilNextUtcDay(at) * SECOND_MS,
        });
      }
      counter = { ...counter, used: counter.used + 1 };
    },
  };
};

export type DailyQuota = {
  /** Spends one of `key`'s requests for today, or returns the rejection once they are used up. */
  consume(key: string): Rejection | undefined;
};

export type DailyQuotaOptions = { perKey: number; maxKeys: number; now?: Now };

/** Requests per client per UTC day, remembering at most `maxKeys` clients (least recent first). */
export const createDailyQuota = ({
  perKey,
  maxKeys,
  now = Date.now,
}: DailyQuotaOptions): DailyQuota => {
  // Map iteration order doubles as LRU order: every use re-inserts the key at the end.
  const counters = new Map<string, DayCounter>();
  return {
    consume(key: string): Rejection | undefined {
      const at = now();
      const counter = today(counters.get(key) ?? { used: 0, day: Number.NaN }, at);
      counters.delete(key);
      if (counter.used >= perKey) {
        counters.set(key, counter);
        return {
          status: 429,
          reason: "daily_quota_exhausted",
          message: "You have reached today's limit for plans. Please try again tomorrow.",
          headers: { "Retry-After": String(secondsUntilNextUtcDay(at)) },
        };
      }
      counters.set(key, { ...counter, used: counter.used + 1 });
      for (const oldest of counters.keys()) {
        if (counters.size <= maxKeys) {
          break;
        }
        counters.delete(oldest);
      }
      return undefined;
    },
  };
};
