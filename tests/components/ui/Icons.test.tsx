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

  it("passes a caller's class through to the svg", () => {
    const { container } = render(<Icons.ShareIcon className="test-icon" />);

    expect(container.querySelector("svg.test-icon")).not.toBeNull();
  });

  it("renders the logo mark as decoration, with or without a custom class", () => {
    const { container, rerender } = render(<Icons.LogoMark />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");

    rerender(<Icons.LogoMark className="test-logo" />);
    expect(container.querySelector("svg.test-logo")).not.toBeNull();
  });
});
