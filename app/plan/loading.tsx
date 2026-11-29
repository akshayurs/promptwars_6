import type { ReactElement } from "react";

import { PlanSkeleton } from "@/components/ui/LoadingPlaceholder";

export default function PlanLoading(): ReactElement {
  return <PlanSkeleton label="your plan" />;
}
