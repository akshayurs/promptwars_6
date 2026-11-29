import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { EnumSelect } from "@/components/intake/EnumSelect";

const OPTIONS = [
  { value: "a", label: "Option A" },
  { value: "b", label: "Option B" },
] as const;

describe("EnumSelect", () => {
  it("reports the chosen value from the closed set", async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<EnumSelect id="s" label="Pick" options={OPTIONS} value="a" onSelect={onSelect} />);

    await user.selectOptions(screen.getByRole("combobox", { name: "Pick" }), "Option B");

    expect(onSelect).toHaveBeenCalledExactlyOnceWith("b");
  });

  it("ignores values outside the set", () => {
    const onSelect = vi.fn();
    render(<EnumSelect id="s" label="Pick" options={OPTIONS} value="a" onSelect={onSelect} />);

    fireEvent.change(screen.getByRole("combobox", { name: "Pick" }), { target: { value: "zzz" } });

    expect(onSelect).not.toHaveBeenCalled();
  });

  it("shows its hint and error as the accessible description", () => {
    render(
      <EnumSelect
        id="s"
        label="Pick"
        options={OPTIONS}
        value="a"
        onSelect={vi.fn()}
        hint="Choose carefully"
        error="Not allowed"
      />,
    );

    expect(screen.getByRole("combobox", { name: "Pick" })).toHaveAccessibleDescription(
      "Choose carefully Not allowed",
    );
  });
});
