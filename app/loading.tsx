import type { ReactElement } from "react";

import { LoadingPlaceholder } from "@/components/ui/LoadingPlaceholder";

export default function Loading(): ReactElement {
  return <LoadingPlaceholder label="the page" className="min-h-screen" />;
}
