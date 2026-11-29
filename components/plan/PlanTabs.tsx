"use client";

import * as Tabs from "@radix-ui/react-tabs";
import type { ReactElement, ReactNode } from "react";

import { CommunityActions } from "@/components/plan/CommunityActions";
import { HealthGuidance } from "@/components/plan/HealthGuidance";
import { IndoorHacks } from "@/components/plan/IndoorHacks";
import { PurifierSizer } from "@/components/plan/PurifierSizer";
import { RoutineList } from "@/components/plan/RoutineList";
import { SwapsImpact } from "@/components/plan/SwapsImpact";
import { ClockIcon, HeartIcon, HomeIcon, LeafIcon, UsersIcon } from "@/components/ui/Icons";
import type { StoredWorkspace } from "@/lib/schema/workspace";

type PlanTabsProps = { workspace: StoredWorkspace; onToggle: (id: string) => void };

type TabDefinition = { value: string; label: string; icon: ReactNode; panel: ReactNode };

const TRIGGER =
  "flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-ink-muted hover:bg-surface-muted hover:text-ink data-[state=active]:bg-brand-soft data-[state=active]:font-semibold data-[state=active]:text-brand";

const tabsFor = ({ workspace, onToggle }: PlanTabsProps): TabDefinition[] => {
  const { plan, air } = workspace;
  const committed = new Set(workspace.commitments);
  return [
    {
      value: "routine",
      label: "Today's routine",
      icon: <ClockIcon />,
      panel: <RoutineList routine={plan.routine} hourly={air.hourly} localNow={air.current.time} />,
    },
    {
      value: "indoor",
      label: "Indoor air",
      icon: <HomeIcon />,
      panel: (
        <div className="flex flex-col gap-4">
          <IndoorHacks hacks={plan.indoorHacks} committed={committed} onToggle={onToggle} />
          <PurifierSizer />
        </div>
      ),
    },
    {
      value: "swaps",
      label: "Swaps and impact",
      icon: <LeafIcon />,
      panel: <SwapsImpact swaps={plan.swaps} committed={committed} onToggle={onToggle} />,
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
};

/** The plan's five sections as keyboard-navigable tabs (arrow keys move between them). */
export const PlanTabs = (props: PlanTabsProps): ReactElement => {
  const tabs = tabsFor(props);
  return (
    <Tabs.Root defaultValue="routine" className="flex min-w-0 flex-col gap-4">
      <Tabs.List
        aria-label="Plan sections"
        className="flex gap-1 overflow-x-auto rounded-xl border border-line bg-surface-raised p-1"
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
          {tab.panel}
        </Tabs.Content>
      ))}
    </Tabs.Root>
  );
};
