import { render, screen, within } from "@testing-library/react";

import { CommunityActions } from "@/components/plan/CommunityActions";

import { makePlan } from "../fixtures";

describe("CommunityActions", () => {
  it("lists each action with how to do it and its impact", () => {
    render(<CommunityActions actions={makePlan().community} />);

    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(
      within(items[0]!).getByRole("heading", { name: "Ask the school to move PE indoors" }),
    ).toBeVisible();
    expect(
      within(items[0]!).getByText("Write to the head teacher with today's forecast."),
    ).toBeVisible();
    expect(within(items[0]!).getByText(/Keeps children out of the smokiest hours/u)).toBeVisible();
    expect(within(items[1]!).getByRole("heading", { name: "Start a car-pool" })).toBeVisible();
  });
});
