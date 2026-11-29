import { render, screen } from "@testing-library/react";

import { LazyFallback } from "@/components/ui/LazyFallback";

describe("LazyFallback", () => {
  it("announces what is loading to screen readers and marks the region busy", () => {
    const { container } = render(<LazyFallback label="your plan" className="h-96" />);

    expect(screen.getByText("Loading your plan…")).toHaveClass("sr-only");
    expect(container.firstElementChild).toHaveAttribute("aria-busy", "true");
    expect(container.firstElementChild).toHaveClass("h-96");
  });
});
