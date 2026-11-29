import { z } from "zod";

import { LIMITS, WORKSPACE_VERSION } from "@/lib/constants";
import { AirSnapshotSchema } from "@/lib/schema/air";
import { IntakeSchema } from "@/lib/schema/intake";
import { PlanSchema } from "@/lib/schema/plan";

const commitments = z.array(z.uuid()).max(LIMITS.swaps.max + LIMITS.indoorHacks.max);

/** When a plan was written: the time of the air data it was based on. */
const planWrittenAt = z.iso.datetime().optional();

const RevisionSchema = z.object({ plan: PlanSchema, commitments, planWrittenAt }).strict();

/** Everything the browser keeps: the intake, the latest plan and air data, and the choices made. */
export const StoredWorkspaceSchema = z
  .object({
    version: z.literal(WORKSPACE_VERSION),
    intake: IntakeSchema,
    plan: PlanSchema,
    air: AirSnapshotSchema,
    /** Ids of the swaps and indoor hacks the household committed to. */
    commitments,
    /** The plan before the last refinement, for one-step undo. */
    previous: RevisionSchema.nullable(),
    planWrittenAt,
    /** When this browser last saved the workspace; old workspaces are discarded on load. */
    savedAt: z.iso.datetime().optional(),
  })
  .strict();

export type StoredWorkspace = z.infer<typeof StoredWorkspaceSchema>;
export type Revision = z.infer<typeof RevisionSchema>;
