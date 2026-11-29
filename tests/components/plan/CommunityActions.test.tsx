import { render, screen, within } from "@testing-library/react";

import { CommunityActions } from "@/components/plan/CommunityActions";

import { makePlan } from "../fixtures";

describe("CommunityActions", () => {
  it("lists each action with how to do it and its impact", () => {
    render(<CommunityActions actions={makePlan().community} />);

    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0]!).getByRole("heading", { name: "School AQI flags" })).toBeVisible();
    expect(within(items[0]!).getByText("Ask the school to fly AQI flags.")).toBeVisible();
    expect(within(items[0]!).getByText(/Children skip outdoor drills on bad days/u)).toBeVisible();
    expect(within(items[0]!).getByText("AI estimate")).toBeVisible();
    expect(within(items[1]!).getByRole("heading", { name: "Report open burning" })).toBeVisible();
  });
});
