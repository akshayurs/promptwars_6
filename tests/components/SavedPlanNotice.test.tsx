import { render, screen } from "@testing-library/react";

import { SavedPlanNotice } from "@/components/SavedPlanNotice";

import { makeIntake, makeWorkspace } from "./fixtures";
import { resetWorkspace, seedWorkspace } from "./helpers";

afterEach(resetWorkspace);

describe("SavedPlanNotice", () => {
  it("keeps an empty slot when no plan is saved, so the form never moves", () => {
    const { container } = render(<SavedPlanNotice />);

    expect(container.firstElementChild).toBeEmptyDOMElement();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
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

    expect(
      screen.getByText("Form filled in from your saved plan for Lahore, Pakistan."),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Open your plan" })).toHaveAttribute("href", "/plan");
  });
});
