import { dataGuards, service } from "@/lib/api/deps";
import { methodNotAllowed } from "@/lib/api/responses";
import { createJsonRoute } from "@/lib/api/route";
import { AirRequestSchema } from "@/lib/schema/api";

export const POST = createJsonRoute({
  schema: AirRequestSchema,
  execute: ({ place }, context) => service.air(place, context),
  guards: dataGuards,
});
export const GET = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
export const OPTIONS = methodNotAllowed;
