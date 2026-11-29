import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { NumberField } from "@/components/intake/NumberField";

describe("NumberField", () => {
  it("uses a numeric keyboard and whole-number steps by default", () => {
    render(<NumberField id="n" label="Count" max={9} value="3" onChange={vi.fn()} />);

    const field = screen.getByRole("spinbutton", { name: "Count" });
    expect(field).toHaveAttribute("inputmode", "numeric");
    expect(field).toHaveAttribute("step", "1");
    expect(field).toHaveAttribute("min", "0");
    expect(field).toHaveAttribute("max", "9");
  });

  it("allows decimals with a decimal keyboard when asked", () => {
    render(<NumberField id="n" label="Distance" max={9} value="3" onChange={vi.fn()} decimals />);

    const field = screen.getByRole("spinbutton", { name: "Distance" });
    expect(field).toHaveAttribute("inputmode", "decimal");
    expect(field).toHaveAttribute("step", "any");
  });

  it("passes the typed text up", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<NumberField id="n" label="Count" max={9} value="" onChange={onChange} />);

    await user.type(screen.getByRole("spinbutton", { name: "Count" }), "4");

    expect(onChange).toHaveBeenCalledExactlyOnceWith("4");
  });
});
