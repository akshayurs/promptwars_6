import type { ReactElement } from "react";

type CommitToggleProps = {
  id: string;
  label: string;
  checked: boolean;
  onToggle: (id: string) => void;
  /** Readable name of the item, so each checkbox has a unique accessible name. */
  itemName: string;
};

/** "I'll do this" checkbox that adds an item to the household's commitments. */
export const CommitToggle = ({
  id,
  label,
  checked,
  onToggle,
  itemName,
}: CommitToggleProps): ReactElement => (
  <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 text-sm font-medium has-checked:border-brand has-checked:bg-brand-soft has-checked:text-brand">
    <input
      type="checkbox"
      className="size-5 accent-brand"
      checked={checked}
      onChange={() => {
        onToggle(id);
      }}
    />
    {label}
    <span className="sr-only">: {itemName}</span>
  </label>
);
