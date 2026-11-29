import { modelGuards, planService } from "@/lib/api/modelDeps";
import { createJsonRoute } from "@/lib/api/route";
import { RefineRequestSchema } from "@/lib/schema/api";

// Model calls can take up to the 45 s request timeout; leave headroom on serverless hosts.
export const maxDuration = 60;

export const POST = createJsonRoute({
  schema: RefineRequestSchema,
  execute: (request, context) => planService.refine(request, context),
  guards: modelGuards,
});
export { DELETE, GET, OPTIONS, PATCH, PUT } from "@/lib/api/postOnly";
