import { render } from "@testing-library/react";

import * as Icons from "@/components/ui/Icons";

const iconNames = Object.keys(Icons).filter((name) => name.endsWith("Icon"));

describe("icons", () => {
  it("exports the icon set", () => {
    expect(iconNames.length).toBeGreaterThan(10);
  });

  it.each(iconNames)("%s is decorative and hidden from assistive tech", (name) => {
    const Icon = Icons[name as keyof typeof Icons];
    const { container } = render(<Icon />);

    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
  });

  it("accepts a custom size class", () => {
    const { container } = render(<Icons.CheckIcon className="size-8" />);

    expect(container.querySelector("svg")).toHaveClass("size-8");
  });

  it("renders the logo mark with default and custom sizes", () => {
    const { container, rerender } = render(<Icons.LogoMark />);
    expect(container.querySelector("svg")).toHaveClass("size-7");

    rerender(<Icons.LogoMark className="size-12" />);
    expect(container.querySelector("svg")).toHaveClass("size-12");
  });
});
