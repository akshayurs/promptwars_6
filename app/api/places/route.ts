import { airService, dataGuards } from "@/lib/api/deps";
import { createJsonRoute } from "@/lib/api/route";
import { PlaceQuerySchema } from "@/lib/schema/api";

export const POST = createJsonRoute({
  schema: PlaceQuerySchema,
  execute: async ({ query }, context) => ({ places: await airService.places(query, context) }),
  guards: dataGuards,
});
export { DELETE, GET, OPTIONS, PATCH, PUT } from "@/lib/api/postOnly";
