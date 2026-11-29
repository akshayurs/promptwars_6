import type { ReactElement } from "react";

import type { CommunityAction } from "@/lib/schema/plan";

/** Things neighbours, schools and resident groups can do together. */
export const CommunityActions = ({
  actions,
}: {
  actions: readonly CommunityAction[];
}): ReactElement => (
  <ul className="grid gap-3 sm:grid-cols-2">
    {actions.map((action) => (
      <li key={action.id} className="flex flex-col gap-2 rounded-xl border border-line p-4">
        <h3 className="font-semibold">{action.title}</h3>
        <p className="text-sm">{action.how}</p>
        <p className="text-sm text-ink-muted">
          <span className="font-medium text-ink">Impact: </span>
          {action.impact}
        </p>
      </li>
    ))}
  </ul>
);
