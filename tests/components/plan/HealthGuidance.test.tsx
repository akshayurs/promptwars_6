import { render, screen, within } from "@testing-library/react";

import { HealthGuidance } from "@/components/plan/HealthGuidance";

import { makePlan } from "../fixtures";

describe("HealthGuidance", () => {
  it("always carries the not-medical-advice disclaimer with emergency cues", () => {
    render(<HealthGuidance notes={[]} />);

    expect(screen.getByText(/General guidance, not medical advice/u)).toBeVisible();
    expect(screen.getByText(/get emergency care now/u)).toBeVisible();
  });

  it("explains an empty list instead of rendering a blank panel", () => {
    render(<HealthGuidance notes={[]} />);

    expect(screen.getByText("No extra guidance for this household today.")).toBeVisible();
  });

  it("shows advice and warning signs for each group present", () => {
    render(<HealthGuidance notes={makePlan().health} />);

    const resp = screen
      .getByRole("heading", {
        name: "People with asthma, COPD or heart conditions",
      })
      .closest("li")!;
    expect(within(resp).getByText("Carry the reliever inhaler.")).toBeVisible();
    expect(within(resp).getByRole("heading", { name: "Watch for" })).toBeVisible();
    expect(within(resp).getByText("Breathlessness at rest")).toBeVisible();
    expect(screen.getByRole("heading", { name: "Children under 12" })).toBeVisible();
    expect(
      screen.queryByText("No extra guidance for this household today."),
    ).not.toBeInTheDocument();
  });

  it("keeps repeated model lines as separate list items", () => {
    const [note] = makePlan().health;
    render(<HealthGuidance notes={[{ ...note!, advice: ["Stay in", "Stay in"] }]} />);

    expect(screen.getAllByText("Stay in")).toHaveLength(2);
  });
});
