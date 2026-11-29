import "server-only";

import type { z } from "zod";

import { LIMITS, OPEN_METEO } from "@/lib/constants";
import { UpstreamError } from "@/lib/upstream";

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export type JsonFetcher = <T>(url: string, schema: z.ZodType<T>, signal: AbortSignal) => Promise<T>;

const UNAVAILABLE = "Live air-quality data is unavailable right now";

const toFailure = (error: unknown): UpstreamError => {
  if (error instanceof UpstreamError) {
    return error;
  }
  if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
    return new UpstreamError("timeout", "Live air-quality data took too long to load");
  }
  return new UpstreamError("upstream", UNAVAILABLE);
};

const readBody = async (response: Response): Promise<unknown> => {
  if (!response.ok) {
    const code = response.status === 429 ? "busy" : "upstream";
    throw new UpstreamError(code, UNAVAILABLE, response.status);
  }
  const text = await response.text();
  if (text.length > LIMITS.upstreamBodyBytes) {
    throw new UpstreamError("malformed", UNAVAILABLE);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new UpstreamError("malformed", UNAVAILABLE);
  }
};

/**
 * GETs JSON from a fixed service URL under a per-attempt timeout, validates it, and retries once
 * on network or server errors (never on a malformed body or a cancelled request).
 */
export const createJsonFetcher =
  (fetch: FetchLike): JsonFetcher =>
  async <T>(url: string, schema: z.ZodType<T>, signal: AbortSignal): Promise<T> => {
    for (let attempt = 0; ; attempt += 1) {
      try {
        const timeout = AbortSignal.timeout(OPEN_METEO.timeoutMs);
        const response = await fetch(url, { signal: AbortSignal.any([signal, timeout]) });
        const parsed = schema.safeParse(await readBody(response));
        if (!parsed.success) {
          throw new UpstreamError("malformed", UNAVAILABLE);
        }
        return parsed.data;
      } catch (error) {
        const failure = toFailure(error);
        if (attempt >= OPEN_METEO.retries || signal.aborted || failure.code === "malformed") {
          throw failure;
        }
      }
    }
  };

/** A service URL with the given query parameters, encoded by the URL API. */
export const withParams = (base: string, params: Record<string, string>): string => {
  const url = new URL(base);
  url.search = new URLSearchParams(params).toString();
  return url.toString();
};
