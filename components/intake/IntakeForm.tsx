"use client";

import { useState, type ReactElement, type ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/Field";
import { CARD_PADDED, SECTION_HEADING } from "@/components/ui/styles";
import type { PendingRequest } from "@/components/usePendingRequest";
import { LIMITS } from "@/lib/constants";
import { FIELD_PATHS, INITIAL_VALUES, type IntakeFormValues } from "@/lib/intakeForm";

import { ErrorSummary } from "./ErrorSummary";
import type { SetValue } from "./fieldProps";
import { HomeFields } from "./HomeFields";
import { HouseholdFields } from "./HouseholdFields";
import { PlacePicker } from "./PlacePicker";
import { TravelFields } from "./TravelFields";
import { useIntakeSubmit } from "./useIntakeSubmit";

const Section = ({ title, children }: { title: string; children: ReactNode }): ReactElement => (
  <fieldset className={`${CARD_PADDED} flex min-w-0 flex-col gap-4`}>
    <legend className={`${SECTION_HEADING} float-left mb-1 w-full`}>{title}</legend>
    {children}
  </fieldset>
);

const SubmitBar = ({ pending }: { pending: PendingRequest }): ReactElement => (
  <div className="flex flex-wrap items-center gap-3">
    <Button type="submit" busy={pending.busy} busyLabel="Writing your plan…">
      Get my clean-air plan
    </Button>
    {pending.busy ? (
      <Button variant="ghost" onClick={pending.cancel}>
        Cancel
      </Button>
    ) : null}
    <p role="status" aria-live="polite" className="text-sm text-ink-muted">
      {pending.statusText}
    </p>
  </div>
);

/** Intake: where the household lives and how it lives; submits to the plan generator. */
export const IntakeForm = (): ReactElement => {
  const [values, setValues] = useState<IntakeFormValues>(INITIAL_VALUES);
  const { errors, formError, summaryRef, pending, submit } = useIntakeSubmit(values);
  const setValue: SetValue = (key, value) => {
    setValues((previous) => ({ ...previous, [key]: value }));
  };
  const groupProps = { values, errors, setValue };
  const notesError = errors[FIELD_PATHS.notes];
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-6">
      <ErrorSummary ref={summaryRef} errors={errors} message={formError} />
      <Section title="1. Where you live">
        <PlacePicker
          place={values.place}
          error={errors.place}
          onChange={(place) => {
            setValue("place", place);
          }}
        />
      </Section>
      <Section title="2. Who lives with you">
        <HouseholdFields {...groupProps} />
      </Section>
      <Section title="3. Your home">
        <HomeFields {...groupProps} />
      </Section>
      <Section title="4. Trips and outdoor time">
        <TravelFields {...groupProps} />
      </Section>
      <Section title="5. Anything else">
        <TextAreaField
          id="intake-notes"
          label="Concerns or constraints (optional)"
          hint="For example: my son has asthma, I must drive on Tuesdays, we live next to a construction site."
          maxLength={LIMITS.notesText}
          value={values.notes}
          onChange={(event) => {
            setValue("notes", event.target.value);
          }}
          {...(notesError === undefined ? {} : { error: notesError })}
        />
      </Section>
      <SubmitBar pending={pending} />
    </form>
  );
};
