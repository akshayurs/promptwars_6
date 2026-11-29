import { render, screen } from "@testing-library/react";

import { SavedPlanNotice } from "@/components/SavedPlanNotice";

import { makeIntake, makeWorkspace } from "./fixtures";
import { resetWorkspace, seedWorkspace } from "./helpers";

afterEach(resetWorkspace);

describe("SavedPlanNotice", () => {
  it("renders nothing when no plan is saved", () => {
    const { container } = render(<SavedPlanNotice />);

    expect(container).toBeEmptyDOMElement();
  });

  it("names the saved place and links to the plan", () => {
    seedWorkspace(
      makeWorkspace({
        intake: makeIntake({
          place: { label: "Lahore, Pakistan", latitude: 31.55, longitude: 74.34 },
        }),
      }),
    );
    render(<SavedPlanNotice />);

    expect(screen.getByText(/You have a saved plan for Lahore, Pakistan\./u)).toBeVisible();
    expect(screen.getByRole("link", { name: "Open your plan" })).toHaveAttribute("href", "/plan");
  });
});
