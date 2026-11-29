import type { ReactElement } from "react";

import { COMMUTE_MODE_OPTIONS, EXERCISE_LABELS, optionsOf } from "@/lib/labels";

import { EnumSelect } from "./EnumSelect";
import { bind, memoGroup, type FieldGroupProps } from "./fieldProps";
import { NumberField } from "./NumberField";

const EXERCISE_OPTIONS = optionsOf(EXERCISE_LABELS);

const CommuteFields = ({ values, errors, setValue }: FieldGroupProps): ReactElement => (
  <>
    <EnumSelect
      {...bind("commuteMode", errors)}
      options={COMMUTE_MODE_OPTIONS}
      value={values.commuteMode}
      onSelect={(value) => {
        setValue("commuteMode", value);
      }}
    />
    {values.commuteMode === "none" ? null : (
      <div className="grid grid-cols-2 gap-4">
        <NumberField
          {...bind("commuteKm", errors)}
          decimals
          value={values.commuteKm}
          onChange={(value) => {
            setValue("commuteKm", value);
          }}
        />
        <NumberField
          {...bind("commuteDays", errors)}
          value={values.commuteDays}
          onChange={(value) => {
            setValue("commuteDays", value);
          }}
        />
      </div>
    )}
  </>
);

const SchoolRunFields = ({ values, errors, setValue }: FieldGroupProps): ReactElement => (
  <>
    <EnumSelect
      {...bind("schoolRunMode", errors)}
      options={COMMUTE_MODE_OPTIONS}
      value={values.schoolRunMode}
      onSelect={(value) => {
        setValue("schoolRunMode", value);
      }}
    />
    {values.schoolRunMode === "none" ? null : (
      <div className="grid grid-cols-2 gap-4">
        <NumberField
          {...bind("schoolRunKm", errors)}
          decimals
          value={values.schoolRunKm}
          onChange={(value) => {
            setValue("schoolRunKm", value);
          }}
        />
        <NumberField
          {...bind("schoolRunDays", errors)}
          value={values.schoolRunDays}
          onChange={(value) => {
            setValue("schoolRunDays", value);
          }}
        />
      </div>
    )}
  </>
);

const Travel = (props: FieldGroupProps): ReactElement => (
  <div className="grid gap-4 sm:grid-cols-2">
    <CommuteFields {...props} />
    <SchoolRunFields {...props} />
    <EnumSelect
      {...bind("exerciseTime", props.errors)}
      options={EXERCISE_OPTIONS}
      value={props.values.exerciseTime}
      onSelect={(value) => {
        props.setValue("exerciseTime", value);
      }}
    />
  </div>
);

/** Daily trips and outdoor time: the biggest levers on both exposure and emissions. */
export const TravelFields = memoGroup(Travel, [
  "commuteMode",
  "commuteKm",
  "commuteDays",
  "schoolRunMode",
  "schoolRunKm",
  "schoolRunDays",
  "exerciseTime",
]);
