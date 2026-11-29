import type { ReactElement } from "react";

import { bind, memoGroup, type FieldGroupProps } from "./fieldProps";
import { NumberField } from "./NumberField";

const COUNT_FIELDS = [
  { key: "adults", hint: undefined },
  { key: "children", hint: "Their lungs are still developing." },
  { key: "olderAdults", hint: undefined },
  { key: "pregnant", hint: "Count them among the adults too." },
  {
    key: "respiratory",
    hint: "Count anyone above with one of these. COPD is a long-term lung disease such as chronic bronchitis.",
  },
] as const;

const HOUSEHOLD_KEYS = [...COUNT_FIELDS.map(({ key }) => key), "pets"] as const;

const Household = ({ values, errors, setValue }: FieldGroupProps): ReactElement => {
  const pets = bind("pets", errors);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {COUNT_FIELDS.map(({ key, hint }) => (
        <NumberField
          key={key}
          {...bind(key, errors)}
          value={values[key]}
          onChange={(value) => {
            setValue(key, value);
          }}
          {...(hint === undefined ? {} : { hint })}
        />
      ))}
      <label className="flex min-h-11 cursor-pointer items-center gap-3 self-end text-sm font-medium">
        <input
          id={pets.id}
          type="checkbox"
          className="size-5 accent-brand"
          checked={values.pets}
          onChange={(event) => {
            setValue("pets", event.target.checked);
          }}
        />
        {pets.label}
      </label>
    </div>
  );
};

/** Who lives at home: drives which health guidance the plan includes. */
export const HouseholdFields = memoGroup(Household, HOUSEHOLD_KEYS);
