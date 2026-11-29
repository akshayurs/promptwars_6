"use client";

import * as Tabs from "@radix-ui/react-tabs";
import dynamic from "next/dynamic";
import Link from "next/link";
import { memo, type ReactElement, type ReactNode } from "react";

import { CombustionSafety } from "@/components/plan/CombustionSafety";
import { CommunityActions } from "@/components/plan/CommunityActions";
import { HealthGuidance } from "@/components/plan/HealthGuidance";
import { IndoorHacks } from "@/components/plan/IndoorHacks";
import { RoutineList } from "@/components/plan/RoutineList";
import { SwapsImpact } from "@/components/plan/SwapsImpact";
import { ClockIcon, HeartIcon, HomeIcon, LeafIcon, UsersIcon } from "@/components/ui/Icons";
import { LoadingPlaceholder } from "@/components/ui/LoadingPlaceholder";
import { TEXT_LINK } from "@/components/ui/styles";
import type { AirSnapshot } from "@/lib/schema/air";
import type { Intake } from "@/lib/schema/intake";
import type { Plan } from "@/lib/schema/plan";

// The sizer sits below the fold of a tab that is not open at first, so its code loads on demand.
const PurifierSizer = dynamic(
  () => import("@/components/plan/PurifierSizer").then((module) => module.PurifierSizer),
  { loading: () => <LoadingPlaceholder label="the purifier sizer" className="h-64" /> },
);

// Narrow props: a commitment toggle or a clock tick leaves plan, air and intake untouched, so the
// memoised tabs re-render only when something they show changes.
type PlanTabsProps = {
  plan: Plan;
  air: AirSnapshot;
  intake: Intake;
  committed: ReadonlySet<string>;
  onToggle: (id: string) => void;
};

type TabDefinition = { value: string; label: string; icon: ReactNode; panel: ReactNode };

// The active tab is marked by a --brand underline (3:1 or more against every surface), not only
// by its tint; forced-colours mode recolours the same border.
const TRIGGER =
  "flex min-h-11 items-center gap-1.5 rounded-t-lg border-b-2 border-transparent px-3 text-sm font-medium text-ink-muted hover:bg-surface-muted hover:text-ink data-[state=active]:border-brand data-[state=active]:bg-brand-soft data-[state=active]:font-semibold data-[state=active]:text-brand";

const METHODOLOGY_LINK = (
  <Link href="/methodology#emissions" className={`${TEXT_LINK} min-h-11 w-fit content-center`}>
    How we calculate these figures
  </Link>
);

const tabsFor = ({ plan, air, intake, committed, onToggle }: PlanTabsProps): TabDefinition[] => [
  {
    value: "routine",
    label: "Today's routine",
    icon: <ClockIcon />,
    panel: (
      <RoutineList
        routine={plan.routine}
        hourly={air.hourly}
        localNow={air.current.time}
        exerciseTime={intake.travel.exerciseTime}
      />
    ),
  },
  {
    value: "indoor",
    label: "Indoor air",
    icon: <HomeIcon />,
    panel: (
      <div className="flex flex-col gap-4">
        <CombustionSafety home={intake.home} />
        <IndoorHacks hacks={plan.indoorHacks} committed={committed} onToggle={onToggle} />
        <PurifierSizer
          rooms={intake.home.rooms}
          purifiers={intake.home.purifiers}
          pm25={air.current.pm25}
        />
      </div>
    ),
  },
  {
    value: "swaps",
    label: "Swaps and impact",
    icon: <LeafIcon />,
    panel: (
      <div className="flex flex-col gap-3">
        <SwapsImpact swaps={plan.swaps} committed={committed} onToggle={onToggle} />
        {METHODOLOGY_LINK}
      </div>
    ),
  },
  {
    value: "health",
    label: "Health",
    icon: <HeartIcon />,
    panel: <HealthGuidance notes={plan.health} />,
  },
  {
    value: "community",
    label: "Community",
    icon: <UsersIcon />,
    panel: <CommunityActions actions={plan.community} />,
  },
];

/** The plan's five sections as keyboard-navigable tabs (arrow keys move between them). */
export const PlanTabs = memo(function PlanTabs(props: PlanTabsProps): ReactElement {
  const tabs = tabsFor(props);
  return (
    <Tabs.Root defaultValue="routine" className="flex min-w-0 flex-col gap-4">
      <Tabs.List
        aria-label="Plan sections"
        className="flex flex-wrap gap-1 rounded-xl border border-line bg-surface-raised p-1"
      >
        {tabs.map((tab) => (
          <Tabs.Trigger key={tab.value} value={tab.value} className={TRIGGER}>
            {tab.icon}
            {tab.label}
          </Tabs.Trigger>
        ))}
      </Tabs.List>
      {tabs.map((tab) => (
        <Tabs.Content key={tab.value} value={tab.value} className="focus-visible:outline-2">
          <h2 className="sr-only">{tab.label}</h2>
          {tab.panel}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
});
