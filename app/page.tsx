import type { ReactElement } from "react";

import { IntakeForm } from "@/components/intake/IntakeForm";
import { SavedPlanNotice } from "@/components/SavedPlanNotice";
import { EYEBROW, PAGE_TITLE } from "@/components/ui/styles";

export default function HomePage(): ReactElement {
  return (
    <div className="flex flex-col gap-8">
      <header className="flex max-w-3xl flex-col gap-3">
        <p className={EYEBROW}>Winter smog and city air</p>
        <h1 className={PAGE_TITLE}>Breathe cleaner air today, and pollute less tomorrow</h1>
        <p className="text-lg text-ink-muted">
          Tell us where you live and how your family lives. ClearAir reads the live air-quality
          forecast for your area and builds a plan for the next 24 hours: when to go out, how to
          clean the air at home, and which swaps cut your emissions, with the impact of each choice
          explained.
        </p>
      </header>
      <SavedPlanNotice />
      <IntakeForm />
    </div>
  );
}
