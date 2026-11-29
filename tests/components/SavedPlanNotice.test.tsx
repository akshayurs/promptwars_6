import { render, screen } from "@testing-library/react";

import { SavedPlanNotice } from "@/components/SavedPlanNotice";

describe("SavedPlanNotice", () => {
  it("names the saved place in full and links to the plan", () => {
    const label = "Delhi, National Capital Territory of Delhi, India";
    render(<SavedPlanNotice placeLabel={label} />);

    expect(screen.getByText(`Form filled in from your saved plan for ${label}.`)).toBeVisible();
    expect(screen.getByRole("link", { name: "Open your plan" })).toHaveAttribute("href", "/plan");
  });
});
