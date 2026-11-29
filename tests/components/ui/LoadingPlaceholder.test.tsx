import { render, screen } from "@testing-library/react";

import { LoadingPlaceholder, PlanSkeleton } from "@/components/ui/LoadingPlaceholder";

describe("LoadingPlaceholder", () => {
  it("announces what is loading to screen readers and marks the region busy", () => {
    const { container } = render(<LoadingPlaceholder label="your plan" className="h-96" />);

    expect(screen.getByText("Loading your plan…")).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute("aria-busy", "true");
  });
});

describe("PlanSkeleton", () => {
  it("announces the plan once while its blocks stay hidden from assistive tech", () => {
    const { container } = render(<PlanSkeleton label="your plan" />);

    expect(screen.getByText("Loading your plan…")).toBeInTheDocument();
    expect(container.firstElementChild).toHaveAttribute("aria-busy", "true");
    expect(container.querySelectorAll("[aria-hidden=true]").length).toBeGreaterThan(1);
  });
});
