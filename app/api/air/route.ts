import { airService, dataGuards } from "@/lib/api/deps";
import { createJsonRoute } from "@/lib/api/route";
import { AirRequestSchema } from "@/lib/schema/api";

export const POST = createJsonRoute({
  schema: AirRequestSchema,
  execute: ({ place }, context) => airService.air(place, context),
  guards: dataGuards,
});
export { DELETE, GET, OPTIONS, PATCH, PUT } from "@/lib/api/postOnly";
