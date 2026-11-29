import { memo, type ComponentType, type MemoExoticComponent } from "react";

import {
  FIELD_PATHS,
  fieldId,
  type EditableKey,
  type FieldIssues,
  type IntakeFormValues,
} from "@/lib/intakeForm";

import { FIELD_HINTS, FIELD_LABELS } from "./fieldLabels";

export type SetValue = <K extends keyof IntakeFormValues>(
  key: K,
  value: IntakeFormValues[K],
) => void;

export type FieldGroupProps = { values: IntakeFormValues; errors: FieldIssues; setValue: SetValue };

type Bound = { id: string; label: string; hint?: string; error?: string };

/**
 * The id, label, range hint and error of the control bound to one form value; `extraHint` comes
 * before the range.
 */
export const bind = (key: EditableKey, errors: FieldIssues, extraHint?: string): Bound => {
  const path = FIELD_PATHS[key];
  const error = errors[path];
  const hint = [extraHint, FIELD_HINTS[key]].filter(Boolean).join(" ");
  return {
    id: fieldId(path),
    label: FIELD_LABELS[key],
    ...(hint === "" ? {} : { hint }),
    ...(error === undefined ? {} : { error }),
  };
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
