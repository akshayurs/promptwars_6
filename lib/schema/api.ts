import { z } from "zod";

import { LIMITS } from "@/lib/constants";
import { AirSnapshotSchema, PlaceSchema } from "@/lib/schema/air";
import { IntakeSchema } from "@/lib/schema/intake";
import { PlanSchema } from "@/lib/schema/plan";
import { userText } from "@/lib/schema/text";

export { PlaceQuerySchema } from "@/lib/schema/air";

export const PlanRequestSchema = z.object({ intake: IntakeSchema }).strict();

export const RefineRequestSchema = z
  .object({
    intake: IntakeSchema,
    plan: PlanSchema,
    instruction: userText(LIMITS.longText, LIMITS.minInstructionChars),
  })
  .strict();

export const AirRequestSchema = z.object({ place: PlaceSchema }).strict();

export const PlanResponseSchema = z
  .object({
    plan: PlanSchema,
    air: AirSnapshotSchema,
    /** The model's direct answer to a refinement request. */
    reply: z.string().max(LIMITS.longText).optional(),
  })
  .strict();

export const PlacesResponseSchema = z.object({ places: z.array(PlaceSchema) }).strict();

export type PlanRequest = z.infer<typeof PlanRequestSchema>;
export type RefineRequest = z.infer<typeof RefineRequestSchema>;
export type PlanResponse = z.infer<typeof PlanResponseSchema>;
