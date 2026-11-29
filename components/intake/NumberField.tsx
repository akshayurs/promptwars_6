import type { ReactElement } from "react";

import { TextField } from "@/components/ui/Field";

type NumberFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint?: string;
  decimals?: boolean;
};

/**
 * Numeric entry as a text input: phones show the number pad, but there is no spinner or scroll-wheel
 * editing; the schema still checks the value is a number in range.
 */
export const NumberField = ({
  value,
  onChange,
  decimals = false,
  ...field
}: NumberFieldProps): ReactElement => (
  <TextField
    {...field}
    type="text"
    inputMode={decimals ? "decimal" : "numeric"}
    pattern={decimals ? "[0-9]*[.]?[0-9]*" : "[0-9]*"}
    autoComplete="off"
    spellCheck={false}
    value={value}
    onChange={(event) => {
      onChange(event.target.value);
    }}
  />
);
