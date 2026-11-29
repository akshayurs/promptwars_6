import type { ReactElement } from "react";

import { TextField } from "@/components/ui/Field";

type NumberFieldProps = {
  id: string;
  label: string;
  value: string;
  max: number;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  decimals?: boolean;
};

/** Numeric text input: numeric keyboard on phones, no spinner-driven accidental edits. */
export const NumberField = ({
  value,
  max,
  onChange,
  decimals = false,
  ...field
}: NumberFieldProps): ReactElement => (
  <TextField
    {...field}
    type="number"
    inputMode={decimals ? "decimal" : "numeric"}
    min={0}
    max={max}
    step={decimals ? "any" : 1}
    value={value}
    onChange={(event) => {
      onChange(event.target.value);
    }}
  />
);
