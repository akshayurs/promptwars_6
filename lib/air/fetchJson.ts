import "server-only";

import type { z } from "zod";

import { HTTP_TOO_MANY_REQUESTS, LIMITS, OPEN_METEO } from "@/lib/constants";
import { readCapped } from "@/lib/http";
import { UpstreamError, wait, withJitter, type Sleep, type UpstreamFailure } from "@/lib/upstream";

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export type JsonFetcher = <T>(url: string, schema: z.ZodType<T>, signal: AbortSignal) => Promise<T>;

export type JsonFetcherOptions = {
  /** Waits before the retry; injectable so tests do not wait. */
  sleep?: Sleep;
  /** Source of retry jitter in [0, 1). */
  random?: () => number;
  /** Per-attempt time limit. */
  timeoutMs?: number;
};

export const UNAVAILABLE = "Live air-quality data is unavailable right now";

// A malformed body or a client error (4xx) will not improve, and retrying a rate-limited (429)
// service only adds load; network failures, timeouts and server errors (5xx) may.
const NOT_RETRIED: ReadonlySet<UpstreamFailure> = new Set(["malformed", "busy"]);
const FIRST_SERVER_ERROR = 500;

const isTransient = ({ code, upstreamStatus }: UpstreamError): boolean =>
  !NOT_RETRIED.has(code) && (upstreamStatus ?? FIRST_SERVER_ERROR) >= FIRST_SERVER_ERROR;

const toFailure = (error: unknown): UpstreamError => {
  if (error instanceof UpstreamError) {
    return error;
  }
  if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
    return new UpstreamError("timeout", "Live air-quality data took too long to load");
  }
  return new UpstreamError("upstream", UNAVAILABLE);
};

const malformed = (): UpstreamError => new UpstreamError("malformed", UNAVAILABLE);

// The body is streamed under a byte cap so an oversized reply is never buffered whole.
const readBody = async (response: Response): Promise<unknown> => {
  if (!response.ok) {
    const code = response.status === HTTP_TOO_MANY_REQUESTS ? "busy" : "upstream";
    throw new UpstreamError(code, UNAVAILABLE, { upstreamStatus: response.status });
  }
  if (Number(response.headers.get("content-length")) > LIMITS.upstreamBodyBytes) {
    throw malformed();
  }
  const bytes = await readCapped(response.body, LIMITS.upstreamBodyBytes);
  if (bytes === null) {
    throw malformed();
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw malformed();
  }
};

/**
 * GETs JSON from a fixed service URL under a per-attempt timeout, refusing redirects, validates it,
 * and retries once after a jittered pause on network or server errors (never on a malformed body,
 * a client error, a rate-limited answer or a cancelled request).
 */
export const createJsonFetcher =
  (
    fetch: FetchLike,
    {
      sleep = wait,
      random = Math.random,
      timeoutMs = OPEN_METEO.timeoutMs,
    }: JsonFetcherOptions = {},
  ): JsonFetcher =>
  async <T>(url: string, schema: z.ZodType<T>, signal: AbortSignal): Promise<T> => {
    for (let attempt = 0; ; attempt += 1) {
      try {
        const timeout = AbortSignal.timeout(timeoutMs);
        const response = await fetch(url, {
          signal: AbortSignal.any([signal, timeout]),
          redirect: "error",
        });
        const parsed = schema.safeParse(await readBody(response));
        if (!parsed.success) {
          throw malformed();
        }
        return parsed.data;
      } catch (error) {
        const failure = toFailure(error);
        if (attempt >= OPEN_METEO.retries || signal.aborted || !isTransient(failure)) {
          throw failure;
        }
        await sleep(withJitter(OPEN_METEO.retryDelayMs, random), signal);
      }
    }
  };

/** A service URL with the given query parameters, encoded by the URL API. */
export const withParams = (base: string, params: Record<string, string>): string => {
  const url = new URL(base);
  url.search = new URLSearchParams(params).toString();
  return url.toString();
};
