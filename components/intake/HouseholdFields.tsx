import type { ReactElement } from "react";

import { LIMITS } from "@/lib/constants";
import { GROUP_LABELS } from "@/lib/labels";

import { bind, type FieldGroupProps } from "./fieldProps";
import { NumberField } from "./NumberField";

const COUNT_FIELDS = [
  { key: "adults", max: LIMITS.maxPeoplePerGroup, hint: undefined },
  { key: "children", max: LIMITS.maxPeoplePerGroup, hint: "Their lungs are still developing." },
  { key: "olderAdults", max: LIMITS.maxPeoplePerGroup, hint: undefined },
  { key: "pregnant", max: LIMITS.maxPregnant, hint: undefined },
  {
    key: "respiratory",
    max: LIMITS.maxPeoplePerGroup,
    hint: "Count anyone above who has one of these conditions.",
  },
] as const;

/** Who lives at home: drives which health guidance the plan includes. */
export const HouseholdFields = ({ values, errors, setValue }: FieldGroupProps): ReactElement => (
  <div className="grid gap-4 sm:grid-cols-2">
    {COUNT_FIELDS.map(({ key, max, hint }) => (
      <NumberField
        key={key}
        {...bind(key, errors)}
        label={GROUP_LABELS[key]}
        max={max}
        value={values[key]}
        onChange={(value) => {
          setValue(key, value);
        }}
        {...(hint === undefined ? {} : { hint })}
      />
    ))}
    <label className="flex min-h-11 cursor-pointer items-center gap-3 self-end text-sm font-medium">
      <input
        id="intake-household-pets"
        type="checkbox"
        className="size-5 accent-brand"
        checked={values.pets}
        onChange={(event) => {
          setValue("pets", event.target.checked);
        }}
      />
      We have pets
    </label>
  </div>
);
