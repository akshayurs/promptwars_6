import { z } from "zod";

import { API } from "@/lib/constants";
import { AirSnapshotSchema, type AirSnapshot, type Place } from "@/lib/schema/air";
import {
  PlacesResponseSchema,
  PlanResponseSchema,
  type PlanRequest,
  type PlanResponse,
  type RefineRequest,
} from "@/lib/schema/api";
import type { FieldIssues } from "@/lib/intakeForm";

export type ApiResult<T> =
  { ok: true; value: T } | { ok: false; message: string; issues: FieldIssues };

const ErrorBodySchema = z.object({
  error: z.string(),
  issues: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
});

const failure = (message: string, issues: FieldIssues = {}): ApiResult<never> => ({
  ok: false,
  message,
  issues,
});

const readFailure = (payload: unknown): ApiResult<never> => {
  const body = ErrorBodySchema.safeParse(payload);
  if (!body.success) {
    return failure("The request could not be completed.");
  }
  const issues = Object.fromEntries(
    (body.data.issues ?? []).map((issue) => [issue.path, issue.message]),
  );
  return failure(body.data.error, issues);
};

// The server gives up on a model call after API.requestTimeoutMs; the browser waits a little longer
// so the server's own timeout message arrives, but never forever on a stalled connection.
const CLIENT_DEADLINE_MS = API.requestTimeoutMs + 15_000;

const networkFailure = (error: unknown): ApiResult<never> => {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "TimeoutError") {
    return failure("The server took too long to answer. Please try again.");
  }
  return failure(
    name === "AbortError" ? "The request was cancelled." : "Network error. Check your connection.",
  );
};

const postJson = async <T>(
  url: string,
  { body, schema, signal }: { body: unknown; schema: z.ZodType<T>; signal: AbortSignal },
): Promise<ApiResult<T>> => {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.any([signal, AbortSignal.timeout(CLIENT_DEADLINE_MS)]),
    });
  } catch (error) {
    return networkFailure(error);
  }
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    return readFailure(payload);
  }
  const parsed = schema.safeParse(payload);
  return parsed.success
    ? { ok: true, value: parsed.data }
    : failure("Unexpected response from the server.");
};

/** Places matching a name, from the server's geocoding proxy. */
export const requestPlaces = async (
  query: string,
  signal: AbortSignal,
): Promise<ApiResult<Place[]>> => {
  const result = await postJson("/api/places", {
    body: { query },
    schema: PlacesResponseSchema,
    signal,
  });
  return result.ok ? { ok: true, value: result.value.places } : result;
};

/** Fresh air data for a place, without a model call. */
export const requestAir = (place: Place, signal: AbortSignal): Promise<ApiResult<AirSnapshot>> =>
  postJson("/api/air", { body: { place }, schema: AirSnapshotSchema, signal });

/** A new plan for the household. */
export const requestPlan = (
  request: PlanRequest,
  signal: AbortSignal,
): Promise<ApiResult<PlanResponse>> =>
  postJson("/api/plan", { body: request, schema: PlanResponseSchema, signal });

/** The plan revised with the household's follow-up request. */
export const requestRefinement = (
  request: RefineRequest,
  signal: AbortSignal,
): Promise<ApiResult<PlanResponse>> =>
  postJson("/api/refine", { body: request, schema: PlanResponseSchema, signal });
