import { z } from "zod";

import { AirSnapshotSchema, type AirSnapshot, type Place } from "@/lib/schema/air";
import {
  PlacesResponseSchema,
  PlanResponseSchema,
  type PlanRequest,
  type PlanResponse,
  type RefineRequest,
} from "@/lib/schema/api";

export type FieldIssues = Record<string, string>;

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
      signal,
    });
  } catch (error) {
    const cancelled = error instanceof Error && error.name === "AbortError";
    return failure(
      cancelled ? "The request was cancelled." : "Network error. Check your connection.",
    );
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
