import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { IndoorHacks } from "@/components/plan/IndoorHacks";

import { IDS, makePlan } from "../fixtures";

const hackItem = (title: string): HTMLElement =>
  screen.getByRole("heading", { level: 3, name: title }).closest("li")!;

describe("IndoorHacks", () => {
  it("shows cost, effort and impact badges, ordered steps and the reason", () => {
    render(<IndoorHacks hacks={makePlan().indoorHacks} committed={new Set()} onToggle={vi.fn()} />);

    const boxFan = hackItem("Box-fan filter");
    expect(within(boxFan).getByText("Low cost")).toBeVisible();
    expect(within(boxFan).getByText("Effort: low")).toBeVisible();
    expect(within(boxFan).getByText("AI-rated impact: high")).toBeVisible();
    expect(within(boxFan).getByText("Tape a MERV 13 filter to a box fan.")).toBeVisible();
    expect(within(boxFan).getByText("Cuts indoor particles quickly.")).toBeVisible();
    expect(within(hackItem("Wet mopping")).getByText("Free")).toBeVisible();
  });

  it("labels medium and higher cost hacks", () => {
    const [first, second] = makePlan().indoorHacks;
    render(
      <IndoorHacks
        hacks={[
          { ...first!, cost: "medium" },
          { ...second!, cost: "high" },
        ]}
        committed={new Set()}
        onToggle={vi.fn()}
      />,
    );

    expect(screen.getByText("Medium cost")).toBeVisible();
    expect(screen.getByText("Higher cost")).toBeVisible();
  });

  it("keeps repeated model steps as separate list items", () => {
    const [first] = makePlan().indoorHacks;
    render(
      <IndoorHacks
        hacks={[{ ...first!, steps: ["Close the window", "Close the window"] }]}
        committed={new Set()}
        onToggle={vi.fn()}
      />,
    );

    expect(screen.getAllByText("Close the window")).toHaveLength(2);
  });

  it("renders model markup as inert text", () => {
    const [first] = makePlan().indoorHacks;
    const { container } = render(
      <IndoorHacks
        hacks={[{ ...first!, title: "<b>Bold</b>", steps: ["<img src=x onerror=alert(1)>"] }]}
        committed={new Set()}
        onToggle={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: "<b>Bold</b>" })).toBeVisible();
    expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeVisible();
    expect(container.querySelector("b, img")).toBeNull();
  });

  it("toggles a hack by id through a uniquely named checkbox", async () => {
    const onToggle = vi.fn();
    const user = userEvent.setup();
    render(
      <IndoorHacks
        hacks={makePlan().indoorHacks}
        committed={new Set([IDS.hackMopping])}
        onToggle={onToggle}
      />,
    );

    expect(screen.getByRole("checkbox", { name: "I'll do this: Wet mopping" })).toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: "I'll do this: Box-fan filter" }));

    expect(onToggle).toHaveBeenCalledExactlyOnceWith(IDS.hackBoxFan);
  });
});
