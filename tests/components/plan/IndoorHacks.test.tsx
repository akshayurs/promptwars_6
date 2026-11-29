import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { IndoorHacks } from "@/components/plan/IndoorHacks";

import { IDS, makePlan } from "../fixtures";

describe("IndoorHacks", () => {
  it("shows cost, effort and impact badges, ordered steps and the reason", () => {
    render(<IndoorHacks hacks={makePlan().indoorHacks} committed={new Set()} onToggle={vi.fn()} />);

    const [seal, purifier, cook] = screen
      .getAllByRole("listitem")
      .filter((item) => within(item).queryByRole("heading", { level: 3 }) !== null);
    expect(within(seal!).getByText("Low cost")).toBeVisible();
    expect(within(seal!).getByText("Effort: low")).toBeVisible();
    expect(within(seal!).getByText("Impact: medium")).toBeVisible();
    expect(within(purifier!).getByText("Higher cost")).toBeVisible();
    expect(within(cook!).getByText("Free")).toBeVisible();
    expect(within(seal!).getByText("Fit draught strips")).toBeVisible();
    expect(within(seal!).getByText("Fewer particles get inside.")).toBeVisible();
  });

  it("labels medium cost hacks", () => {
    const [first] = makePlan().indoorHacks;
    render(
      <IndoorHacks
        hacks={[{ ...first!, cost: "medium" }]}
        committed={new Set()}
        onToggle={vi.fn()}
      />,
    );

    expect(screen.getByText("Medium cost")).toBeVisible();
  });

  it("toggles a hack by id through a uniquely named checkbox", async () => {
    const onToggle = vi.fn();
    const user = userEvent.setup();
    render(
      <IndoorHacks
        hacks={makePlan().indoorHacks}
        committed={new Set([IDS.hackCook])}
        onToggle={onToggle}
      />,
    );

    expect(
      screen.getByRole("checkbox", { name: "I'll do this: Ventilate while cooking" }),
    ).toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: "I'll do this: Seal door gaps" }));

    expect(onToggle).toHaveBeenCalledExactlyOnceWith(IDS.hackSeal);
  });
});
