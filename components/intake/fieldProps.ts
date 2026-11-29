import { memo, type ComponentType, type MemoExoticComponent } from "react";

import type { FieldIssues } from "@/lib/client";
import { FIELD_PATHS, fieldId, type EditableKey, type IntakeFormValues } from "@/lib/intakeForm";

import { FIELD_LABELS } from "./fieldLabels";

export type SetValue = <K extends keyof IntakeFormValues>(
  key: K,
  value: IntakeFormValues[K],
) => void;

export type FieldGroupProps = { values: IntakeFormValues; errors: FieldIssues; setValue: SetValue };

/** The id, label and error shared by every control bound to one form value. */
export const bind = (
  key: EditableKey,
  errors: FieldIssues,
): { id: string; label: string; error?: string } => {
  const path = FIELD_PATHS[key];
  const error = errors[path];
  return { id: fieldId(path), label: FIELD_LABELS[key], ...(error === undefined ? {} : { error }) };
};

/**
 * A field group that re-renders only when one of its own values, the errors or the setter change,
 * so typing in one section leaves the others alone.
 */
export const memoGroup = (
  Group: ComponentType<FieldGroupProps>,
  keys: readonly EditableKey[],
): MemoExoticComponent<ComponentType<FieldGroupProps>> =>
  memo(
    Group,
    (previous, next) =>
      previous.errors === next.errors &&
      previous.setValue === next.setValue &&
      keys.every((key) => previous.values[key] === next.values[key]),
  );
