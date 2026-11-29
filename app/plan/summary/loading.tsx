import type { ReactElement } from "react";

import { LoadingPlaceholder } from "@/components/ui/LoadingPlaceholder";

export default function SummaryLoading(): ReactElement {
  return <LoadingPlaceholder label="your summary" className="min-h-screen" />;
}
