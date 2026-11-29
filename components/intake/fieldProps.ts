import type { FieldIssues } from "@/lib/client";
import { FIELD_PATHS, fieldId, type IntakeFormValues } from "@/lib/intakeForm";

export type SetValue = <K extends keyof IntakeFormValues>(
  key: K,
  value: IntakeFormValues[K],
) => void;

export type FieldGroupProps = { values: IntakeFormValues; errors: FieldIssues; setValue: SetValue };

type Editable = keyof typeof FIELD_PATHS;

/** The id and error props shared by every control bound to one form value. */
export const bind = (key: Editable, errors: FieldIssues): { id: string; error?: string } => {
  const path = FIELD_PATHS[key];
  const error = errors[path];
  return { id: fieldId(path), ...(error === undefined ? {} : { error }) };
};
