import { dataGuards, service } from "@/lib/api/deps";
import { createJsonRoute } from "@/lib/api/route";
import { AirRequestSchema } from "@/lib/schema/api";

export const POST = createJsonRoute({
  schema: AirRequestSchema,
  execute: ({ place }, context) => service.air(place, context),
  guards: dataGuards,
});
export { DELETE, GET, OPTIONS, PATCH, PUT } from "@/lib/api/postOnly";
