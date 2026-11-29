import { WORKSPACE_VERSION } from "@/lib/constants";
import type { AirSnapshot } from "@/lib/schema/air";
import type { PlanResponse } from "@/lib/schema/api";
import type { Intake } from "@/lib/schema/intake";
import type { Plan } from "@/lib/schema/plan";
import type { StoredWorkspace } from "@/lib/schema/workspace";

export type WorkspaceState = StoredWorkspace | null;

export type WorkspaceAction =
  | { type: "start"; intake: Intake; response: PlanResponse }
  | { type: "refine"; response: PlanResponse }
  | { type: "undo" }
  | { type: "toggleCommitment"; id: string }
  | { type: "updateAir"; air: AirSnapshot }
  | { type: "clear" };

const normaliseTitle = (title: string): string => title.trim().toLowerCase();

// A refined plan has new ids; commitments follow items whose title did not change.
const carryCommitments = (from: Plan, to: Plan, committed: readonly string[]): string[] => {
  const chosen = new Set(committed);
  const chosenTitles = new Set(
    [
      ...from.swaps.map((swap) => ({ id: swap.id, title: swap.alternative })),
      ...from.indoorHacks.map((hack) => ({ id: hack.id, title: hack.title })),
    ]
      .filter((item) => chosen.has(item.id))
      .map((item) => normaliseTitle(item.title)),
  );
  return [
    ...to.swaps.map((swap) => ({ id: swap.id, title: swap.alternative })),
    ...to.indoorHacks.map((hack) => ({ id: hack.id, title: hack.title })),
  ]
    .filter((item) => chosenTitles.has(normaliseTitle(item.title)))
    .map((item) => item.id);
};

const toggle = (ids: readonly string[], id: string): string[] =>
  ids.includes(id) ? ids.filter((existing) => existing !== id) : [...ids, id];

const knownIds = (plan: Plan): ReadonlySet<string> =>
  new Set([...plan.swaps, ...plan.indoorHacks].map((item) => item.id));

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

type UpdateAction = Exclude<WorkspaceAction, { type: "start" } | { type: "clear" }>;

const updateWorkspace = (state: StoredWorkspace, action: UpdateAction): StoredWorkspace => {
  switch (action.type) {
    case "refine":
      return {
        ...state,
        plan: action.response.plan,
        air: action.response.air,
        commitments: carryCommitments(state.plan, action.response.plan, state.commitments),
        previous: { plan: state.plan, commitments: state.commitments },
      };
    case "undo":
      return state.previous === null ? state : { ...state, ...state.previous, previous: null };
    case "toggleCommitment":
      return knownIds(state.plan).has(action.id)
        ? { ...state, commitments: toggle(state.commitments, action.id) }
        : state;
    case "updateAir":
      return { ...state, air: action.air };
  }
};
