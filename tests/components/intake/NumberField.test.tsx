import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { NumberField } from "@/components/intake/NumberField";

describe("NumberField", () => {
  it("is a text input with a numeric keypad, so wheel and spinner cannot change it", () => {
    render(<NumberField id="n" label="Count" value="3" onChange={vi.fn()} />);

    const field = screen.getByRole("textbox", { name: "Count" });
    expect(field).toHaveAttribute("type", "text");
    expect(field).toHaveAttribute("inputmode", "numeric");
    expect(field).toHaveAttribute("pattern", "[0-9]*");
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
  });

  it("allows decimals with a decimal keypad when asked", () => {
    render(<NumberField id="n" label="Distance" value="3" onChange={vi.fn()} decimals />);

    const field = screen.getByRole("textbox", { name: "Distance" });
    expect(field).toHaveAttribute("inputmode", "decimal");
    expect(field).toHaveAttribute("pattern", "[0-9]*[.]?[0-9]*");
  });

  it("passes the typed text up", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<NumberField id="n" label="Count" value="" onChange={onChange} />);

    await user.type(screen.getByRole("textbox", { name: "Count" }), "4");

    expect(onChange).toHaveBeenCalledExactlyOnceWith("4");
  });
});
