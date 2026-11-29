import { modelGuards, service } from "@/lib/api/deps";
import { methodNotAllowed } from "@/lib/api/responses";
import { createJsonRoute } from "@/lib/api/route";
import { PlanRequestSchema } from "@/lib/schema/api";

// Model calls can take up to the 45 s request timeout; leave headroom on serverless hosts.
export const maxDuration = 60;

export const POST = createJsonRoute({
  schema: PlanRequestSchema,
  execute: (request, context) => service.plan(request, context),
  guards: modelGuards,
});
export const GET = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
export const OPTIONS = methodNotAllowed;
