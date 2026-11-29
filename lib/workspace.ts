import { WORKSPACE_VERSION } from "@/lib/constants";
import type { AirSnapshot } from "@/lib/schema/air";
import type { PlanResponse } from "@/lib/schema/api";
import type { Intake } from "@/lib/schema/intake";
import type { Plan } from "@/lib/schema/plan";
import type { Revision, StoredWorkspace } from "@/lib/schema/workspace";

export type WorkspaceState = StoredWorkspace | null;

export type WorkspaceAction =
  | { type: "start"; intake: Intake; response: PlanResponse }
  | { type: "refine"; response: PlanResponse }
  | { type: "undo" }
  | { type: "toggleCommitment"; id: string }
  | { type: "updateAir"; air: AirSnapshot }
  | { type: "clear" };

type UpdateAction = Exclude<WorkspaceAction, { type: "start" } | { type: "clear" }>;

const normaliseTitle = (title: string): string => title.trim().toLowerCase();

const committable = (plan: Plan): Array<{ id: string; title: string }> => [
  ...plan.swaps.map((swap) => ({ id: swap.id, title: swap.alternative })),
  ...plan.indoorHacks.map((hack) => ({ id: hack.id, title: hack.title })),
];

// A refined plan has new ids; commitments follow items whose title did not change.
const carryCommitments = (from: Plan, to: Plan, committed: readonly string[]): string[] => {
  const chosen = new Set(committed);
  const chosenTitles = new Set(
    committable(from)
      .filter((item) => chosen.has(item.id))
      .map((item) => normaliseTitle(item.title)),
  );
  return committable(to)
    .filter((item) => chosenTitles.has(normaliseTitle(item.title)))
    .map((item) => item.id);
};

const toggle = (ids: readonly string[], id: string): string[] =>
  ids.includes(id) ? ids.filter((existing) => existing !== id) : [...ids, id];

const knownIds = (plan: Plan): ReadonlySet<string> =>
  new Set(committable(plan).map((item) => item.id));

const writtenAt = (time: string | undefined): { planWrittenAt?: string } =>
  time === undefined ? {} : { planWrittenAt: time };

const revisionOf = ({ plan, commitments, planWrittenAt }: StoredWorkspace): Revision => ({
  plan,
  commitments,
  ...writtenAt(planWrittenAt),
});

const restore = (
  { planWrittenAt: _current, ...state }: StoredWorkspace,
  { plan, commitments, planWrittenAt }: Revision,
): StoredWorkspace => ({
  ...state,
  plan,
  commitments,
  previous: null,
  ...writtenAt(planWrittenAt),
});

// Responses can land out of order (an air refresh racing a refinement): older air never wins.
const isOlder = (air: AirSnapshot, than: AirSnapshot): boolean =>
  Date.parse(air.fetchedAt) < Date.parse(than.fetchedAt);

// The server caches air for a while, so a refresh can return the snapshot already shown.
const isNotNewer = (air: AirSnapshot, than: AirSnapshot): boolean =>
  Date.parse(air.fetchedAt) <= Date.parse(than.fetchedAt);

const updateWorkspace = (state: StoredWorkspace, action: UpdateAction): StoredWorkspace => {
  switch (action.type) {
    case "refine":
      return {
        ...state,
        plan: action.response.plan,
        air: isOlder(action.response.air, state.air) ? state.air : action.response.air,
        commitments: carryCommitments(state.plan, action.response.plan, state.commitments),
        previous: revisionOf(state),
        planWrittenAt: action.response.air.fetchedAt,
      };
    case "undo":
      return state.previous === null ? state : restore(state, state.previous);
    case "toggleCommitment":
      return knownIds(state.plan).has(action.id)
        ? { ...state, commitments: toggle(state.commitments, action.id) }
        : state;
    case "updateAir":
      return isNotNewer(action.air, state.air) ? state : { ...state, air: action.air };
  }
};

/** Pure state transitions for the stored workspace; unknown or no-op actions keep the same state. */
export const workspaceReducer = (
  state: WorkspaceState,
  action: WorkspaceAction,
): WorkspaceState => {
  switch (action.type) {
    case "start":
      return {
        version: WORKSPACE_VERSION,
        intake: action.intake,
        plan: action.response.plan,
        air: action.response.air,
        commitments: [],
        previous: null,
        planWrittenAt: action.response.air.fetchedAt,
      };
    case "clear":
      return null;
    case "refine":
    case "undo":
    case "toggleCommitment":
    case "updateAir":
      return state === null ? null : updateWorkspace(state, action);
  }
};
