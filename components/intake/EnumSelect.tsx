import type { ReactElement } from "react";

import { SelectField } from "@/components/ui/Field";

type EnumSelectProps<K extends string> = {
  id: string;
  label: string;
  options: ReadonlyArray<{ value: K; label: string }>;
  value: K;
  onSelect: (value: K) => void;
  error?: string;
  hint?: string;
};

/** Select bound to a closed set of values; anything outside the set is ignored. */
export const EnumSelect = <K extends string>({
  options,
  onSelect,
  ...field
}: EnumSelectProps<K>): ReactElement => (
  <SelectField
    {...field}
    options={options}
    onChange={(event) => {
      const match = options.find((option) => option.value === event.target.value);
      if (match) {
        onSelect(match.value);
      }
    }}
  />
);
