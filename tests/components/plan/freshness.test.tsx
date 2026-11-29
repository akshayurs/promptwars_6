import { render, screen } from "@testing-library/react";

import { ageText, minutesSince } from "@/components/plan/freshness";
import { PlanHeader } from "@/components/plan/PlanHeader";

import { makeWorkspace } from "../fixtures";

const NOW = Date.parse("2029-06-03T12:00:00.000Z");

describe("data age", () => {
  it.each([
    ["2029-06-03T12:00:30.000Z", "just now"],
    ["2029-06-03T11:48:00.000Z", "12 min ago"],
    ["2029-06-03T11:00:00.000Z", "1 hour ago"],
    ["2029-06-03T09:00:00.000Z", "3 hours ago"],
    ["2029-06-02T12:00:00.000Z", "1 day ago"],
    ["2029-06-01T10:00:00.000Z", "2 days ago"],
  ])("describes %s as %s", (iso, text) => {
    expect(ageText(iso, NOW)).toBe(text);
  });

  it("never reports a negative age for a skewed device clock", () => {
    expect(minutesSince("2029-06-03T13:00:00.000Z", NOW)).toBe(0);
  });
});

describe("PlanHeader", () => {
  it("leaves out the plan's age when it was saved before ages were kept", () => {
    const { intake, plan } = makeWorkspace();
    render(
      <PlanHeader
        placeLabel={intake.place.label}
        headline={plan.headline}
        overview={plan.overview}
        planWrittenAt={undefined}
      />,
    );

    expect(screen.queryByText(/Plan written/u)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit household details" })).toBeVisible();
  });
});
