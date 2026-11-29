import { API } from "@/lib/constants";

export type UpstreamFailure = "timeout" | "malformed" | "upstream" | "busy";

export type UpstreamDetails = {
  /** HTTP status the dependency answered with, for logs. */
  upstreamStatus?: number;
  /** How long the dependency asked callers to wait before trying again. */
  retryAfterMs?: number;
};

/** A dependency (the model or the air-data service) failed; routes map `code` to a status. */
export class UpstreamError extends Error {
  readonly upstreamStatus: number | undefined;
  readonly retryAfterMs: number | undefined;

  constructor(
    public readonly code: UpstreamFailure,
    message: string,
    details: UpstreamDetails = {},
  ) {
    super(message);
    this.name = "UpstreamError";
    this.upstreamStatus = details.upstreamStatus;
    this.retryAfterMs = details.retryAfterMs;
  }
}

/** Waits before a retry, ending early when `signal` aborts; injectable so tests do not wait. */
export type Sleep = (ms: number, signal?: AbortSignal) => Promise<void>;

export const wait: Sleep = (ms, signal) =>
  new Promise((resolve) => {
    const done = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener("abort", done, { once: true });
  });

/** Spreads a retry delay over [delay × (1 − ratio), delay] so concurrent retries do not align. */
export const withJitter = (delayMs: number, random: () => number = Math.random): number =>
  Math.round(delayMs * (1 - API.retryJitterRatio * random()));

const CANCELLED = "The request was cancelled or took too long";

/**
 * Settles with `work`, or rejects with a timeout as soon as `signal` aborts, so a caller is never
 * held by work that ignores its signal.
 */
export const untilAborted = <T>(work: Promise<T>, signal: AbortSignal): Promise<T> => {
  const aborted = Promise.withResolvers<never>();
  const onAbort = (): void => {
    aborted.reject(new UpstreamError("timeout", CANCELLED));
  };
  if (signal.aborted) {
    onAbort();
  } else {
    signal.addEventListener("abort", onAbort, { once: true });
  }
  return Promise.race([aborted.promise, work]).finally(() => {
    signal.removeEventListener("abort", onAbort);
  });
};
