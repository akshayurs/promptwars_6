import type { ReactElement } from "react";

import { LIMITS } from "@/lib/constants";
import { COMMUTE_MODE_OPTIONS, EXERCISE_LABELS, optionsOf } from "@/lib/labels";

import { EnumSelect } from "./EnumSelect";
import { bind, type FieldGroupProps } from "./fieldProps";
import { NumberField } from "./NumberField";

const EXERCISE_OPTIONS = optionsOf(EXERCISE_LABELS);

const CommuteFields = ({ values, errors, setValue }: FieldGroupProps): ReactElement => (
  <>
    <EnumSelect
      {...bind("commuteMode", errors)}
      label="Work or college commute"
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
          label="One way (km)"
          decimals
          max={LIMITS.maxCommuteKm}
          value={values.commuteKm}
          onChange={(value) => {
            setValue("commuteKm", value);
          }}
        />
        <NumberField
          {...bind("commuteDays", errors)}
          label="Days a week"
          max={LIMITS.daysPerWeek}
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
      label="School run"
      options={COMMUTE_MODE_OPTIONS}
      value={values.schoolRunMode}
      onSelect={(value) => {
        setValue("schoolRunMode", value);
      }}
    />
    {values.schoolRunMode === "none" ? null : (
      <NumberField
        {...bind("schoolRunKm", errors)}
        label="School run, one way (km)"
        decimals
        max={LIMITS.maxSchoolRunKm}
        value={values.schoolRunKm}
        onChange={(value) => {
          setValue("schoolRunKm", value);
        }}
      />
    )}
  </>
);

/** Daily trips and outdoor time: the biggest levers on both exposure and emissions. */
export const TravelFields = (props: FieldGroupProps): ReactElement => (
  <div className="grid gap-4 sm:grid-cols-2">
    <CommuteFields {...props} />
    <SchoolRunFields {...props} />
    <EnumSelect
      {...bind("exerciseTime", props.errors)}
      label="Usual outdoor exercise"
      options={EXERCISE_OPTIONS}
      value={props.values.exerciseTime}
      onSelect={(value) => {
        props.setValue("exerciseTime", value);
      }}
    />
  </div>
);
