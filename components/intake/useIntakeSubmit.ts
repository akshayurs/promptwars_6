"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type RefObject, type SyntheticEvent } from "react";

import { usePendingRequest, type PendingRequest } from "@/components/usePendingRequest";
import { requestPlan } from "@/lib/client";
import { validateIntake, type FieldIssues, type IntakeFormValues } from "@/lib/intakeForm";
import { PLAN_LONG_WAIT } from "@/lib/messages";
import type { WorkspaceAction } from "@/lib/workspace";

const PENDING_TEXTS = {
  pending: "Reading live air data and writing your plan…",
  longWait: PLAN_LONG_WAIT,
  cancelled: "Plan request cancelled.",
};

const REQUEST_PREFIX = "intake.";

const withoutPrefix = (issues: FieldIssues): FieldIssues =>
  Object.fromEntries(
    Object.entries(issues).map(([path, message]) => [
      path.startsWith(REQUEST_PREFIX) ? path.slice(REQUEST_PREFIX.length) : path,
      message,
    ]),
  );

export type IntakeSubmission = {
  errors: FieldIssues;
  formError: string;
  summaryRef: RefObject<HTMLDivElement | null>;
  pending: PendingRequest;
  submit: (event: SyntheticEvent<HTMLFormElement>) => void;
};

/**
 * Validates with the shared schema, posts the intake, starts the workspace and opens the plan.
 * Every failed attempt moves focus to the error summary; a second submit while one runs is ignored.
 */
export const useIntakeSubmit = (
  values: IntakeFormValues,
  dispatch: (action: WorkspaceAction) => void,
): IntakeSubmission => {
  const router = useRouter();
  const [errors, setErrors] = useState<FieldIssues>({});
  const [formError, setFormError] = useState("");
  const [failures, setFailures] = useState(0);
  const summaryRef = useRef<HTMLDivElement>(null);
  const pending = usePendingRequest(PENDING_TEXTS);

  useEffect(() => {
    if (failures > 0) {
      summaryRef.current?.focus();
    }
  }, [failures]);

  const report = (issues: FieldIssues, message: string): void => {
    setErrors(issues);
    setFormError(message);
    if (Object.keys(issues).length > 0 || message !== "") {
      setFailures((count) => count + 1);
    }
  };

  const send = async (): Promise<void> => {
    const validation = validateIntake(values);
    if (!validation.ok) {
      report(validation.errors, "");
      return;
    }
    report({}, "");
    const signal = pending.begin();
    const result = await requestPlan({ intake: validation.intake }, signal);
    if (!pending.settle(signal)) {
      return;
    }
    if (!result.ok) {
      report(withoutPrefix(result.issues), result.message);
      return;
    }
    dispatch({ type: "start", intake: validation.intake, response: result.value });
    router.push("/plan");
  };

  return {
    errors,
    formError,
    summaryRef,
    pending,
    submit: (event) => {
      event.preventDefault();
      if (!pending.busy) {
        void send();
      }
    },
  };
};
