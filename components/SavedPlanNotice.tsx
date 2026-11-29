import Link from "next/link";
import type { ReactElement } from "react";

import { TEXT_LINK } from "@/components/ui/styles";

/** Points back to the plan already saved in this browser; wraps on narrow screens, never clips. */
export const SavedPlanNotice = ({ placeLabel }: { placeLabel: string }): ReactElement => (
  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-brand/35 bg-brand-soft px-4 py-2 text-sm wrap-anywhere">
    <span>Form filled in from your saved plan for {placeLabel}.</span>
    <Link href="/plan" className={`${TEXT_LINK} inline-flex min-h-11 items-center`}>
      Open your plan
    </Link>
  </p>
);
