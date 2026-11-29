"use client";

import { useCallback, useRef, useState, type ReactElement, type ReactNode } from "react";

import { SavedPlanNotice } from "@/components/SavedPlanNotice";
import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/Field";
import { LoadingPlaceholder } from "@/components/ui/LoadingPlaceholder";
import { CARD_PADDED, SECTION_HEADING } from "@/components/ui/styles";
import type { PendingRequest } from "@/components/usePendingRequest";
import { useWorkspace } from "@/components/useWorkspace";
import { LIMITS } from "@/lib/constants";
import {
  FIELD_PATHS,
  INITIAL_VALUES,
  valuesFromIntake,
  type IntakeFormValues,
} from "@/lib/intakeForm";
import type { WorkspaceAction } from "@/lib/workspace";

import { ErrorSummary } from "./ErrorSummary";
import { FIELD_LABELS } from "./fieldLabels";
import type { SetValue } from "./fieldProps";
import { HomeFields } from "./HomeFields";
import { HouseholdFields } from "./HouseholdFields";
import { PlacePicker } from "./PlacePicker";
import { TravelFields } from "./TravelFields";
import { useIntakeSubmit } from "./useIntakeSubmit";

// Each section title is a heading inside its legend, so screen readers can jump between sections.
const Section = ({ title, children }: { title: string; children: ReactNode }): ReactElement => (
  <fieldset className={`${CARD_PADDED} flex min-w-0 flex-col gap-4`}>
    <legend className="float-left mb-1 w-full">
      <h2 className={SECTION_HEADING}>{title}</h2>
    </legend>
    {children}
  </fieldset>
);

const SubmitBar = ({ pending }: { pending: PendingRequest }): ReactElement => {
  const submitRef = useRef<HTMLButtonElement>(null);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-ink-muted">
        To write your plan, ClearAir sends your household details and notes, with your area&apos;s
        air data, to Google Gemini. The plan is saved only in this browser.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button ref={submitRef} type="submit" busy={pending.busy} busyLabel="Writing your plan…">
          Get my clean-air plan
        </Button>
        {pending.busy ? (
          <Button
            variant="ghost"
            onClick={() => {
              pending.cancel();
              submitRef.current?.focus();
            }}
          >
            Cancel
          </Button>
        ) : null}
        <p role="status" aria-live="polite" className="text-sm text-ink-muted">
          {pending.statusText}
        </p>
      </div>
    </div>
  );
};

type FormProps = { initial: IntakeFormValues; dispatch: (action: WorkspaceAction) => void };

const Form = ({ initial, dispatch }: FormProps): ReactElement => {
  const [values, setValues] = useState<IntakeFormValues>(initial);
  const { errors, formError, summaryRef, pending, submit } = useIntakeSubmit(values, dispatch);
  const setValue: SetValue = useCallback((key, value) => {
    setValues((previous) => ({ ...previous, [key]: value }));
  }, []);
  const setPlace = useCallback((place: IntakeFormValues["place"]) => {
    setValues((previous) => ({ ...previous, place }));
  }, []);
  const groupProps = { values, errors, setValue };
  const notesError = errors[FIELD_PATHS.notes];
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-6">
      <ErrorSummary ref={summaryRef} errors={errors} message={formError} />
      <Section title="1. Where you live">
        <PlacePicker place={values.place} error={errors.place} onChange={setPlace} />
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
          label={FIELD_LABELS.notes}
          hint="For example: we must drive on Tuesdays, or we live next to a construction site. Leave out names and medical details; the household section already covers health needs."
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

/**
 * Intake: where the household lives and how it lives; submits to the plan generator. A saved plan's
 * answers fill the form, so a new plan only needs the details that changed. Until the browser store
 * has loaded, a placeholder holds the space, so the form mounts once with the right values.
 */
export const IntakeForm = (): ReactElement => {
  const { status, workspace, dispatch } = useWorkspace();
  if (status === "loading") {
    return <LoadingPlaceholder label="the form" className="min-h-[120rem]" />;
  }
  const saved = workspace?.intake ?? null;
  return (
    <>
      {saved === null ? null : <SavedPlanNotice placeLabel={saved.place.label} />}
      <Form
        initial={saved === null ? INITIAL_VALUES : valuesFromIntake(saved)}
        dispatch={dispatch}
      />
    </>
  );
};
