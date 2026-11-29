import type { ReactElement } from "react";

import { CommitToggle } from "@/components/plan/CommitToggle";
import { badgeClass } from "@/components/ui/styles";
import type { IndoorHack } from "@/lib/schema/plan";

type IndoorHacksProps = {
  hacks: readonly IndoorHack[];
  committed: ReadonlySet<string>;
  onToggle: (id: string) => void;
};

const COST_LABELS: Record<IndoorHack["cost"], string> = {
  free: "Free",
  low: "Low cost",
  medium: "Medium cost",
  high: "Higher cost",
};

/** Indoor air fixes, cheapest first, each with steps and its effect. */
export const IndoorHacks = ({ hacks, committed, onToggle }: IndoorHacksProps): ReactElement => (
  <ul className="flex flex-col gap-3">
    {hacks.map((hack) => (
      <li key={hack.id} className="flex flex-col gap-2 rounded-xl border border-line p-4">
        <h3 className="font-semibold">{hack.title}</h3>
        <p className="flex flex-wrap gap-1.5">
          <span className={badgeClass("brand")}>{COST_LABELS[hack.cost]}</span>
          <span className={badgeClass("brand")}>Effort: {hack.effort}</span>
          <span className={badgeClass(hack.impact === "high" ? "success" : "brand")}>
            AI-rated impact: {hack.impact}
          </span>
        </p>
        <ol className="list-decimal pl-5 text-sm">
          {hack.steps.map((step, index) => (
            // Model text can repeat, so the position keeps keys unique.
            <li key={`${String(index)}-${step}`}>{step}</li>
          ))}
        </ol>
        <p className="text-sm text-ink-muted">
          <span className="font-medium text-ink">Why it helps: </span>
          {hack.why}
        </p>
        <CommitToggle
          id={hack.id}
          label="I'll do this"
          itemName={hack.title}
          checked={committed.has(hack.id)}
          onToggle={onToggle}
        />
      </li>
    ))}
  </ul>
);
