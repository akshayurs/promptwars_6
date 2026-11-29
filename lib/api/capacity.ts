import "server-only";

import { API, DAY_MS, SECOND_MS } from "@/lib/constants";

import { unavailable } from "./rejections";
import type { Rejection } from "./responses";

export type Admission = { release: () => void } | { rejection: Rejection };

/** Process-wide admission for expensive work, shared by every client. */
export type Capacity = { admit(): Admission };

export type CapacityOptions = {
  maxConcurrent: number;
  /** Admissions per UTC day; 0 turns the work off. */
  dailyBudget: number;
  now?: () => number;
};

const secondsUntilNextUtcDay = (at: number): number =>
  Math.ceil((DAY_MS - (at % DAY_MS)) / SECOND_MS);

/**
 * Caps concurrent model generations and spend per UTC day across all clients, so a burst from
 * many addresses can neither fan out unbounded model calls nor run up an unbounded bill.
 */
export const createCapacity = ({
  maxConcurrent,
  dailyBudget,
  now = Date.now,
}: CapacityOptions): Capacity => {
  let running = 0;
  let day = Number.NaN;
  let used = 0;
  return {
    admit(): Admission {
      const at = now();
      const today = Math.floor(at / DAY_MS);
      if (today !== day) {
        day = today;
        used = 0;
      }
      if (used >= dailyBudget) {
        return {
          rejection: unavailable(
            "budget_exhausted",
            "The planner has reached today's limit. Please try again tomorrow.",
            secondsUntilNextUtcDay(at),
          ),
        };
      }
      if (running >= maxConcurrent) {
        return {
          rejection: unavailable(
            "at_capacity",
            "The planner is busy right now. Please try again in a moment.",
            API.busyRetryAfterSeconds,
          ),
        };
      }
      used += 1;
      running += 1;
      let released = false;
      return {
        release: () => {
          if (!released) {
            released = true;
            running -= 1;
          }
        },
      };
    },
  };
};
