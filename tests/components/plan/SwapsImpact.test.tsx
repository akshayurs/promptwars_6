import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { SwapsImpact } from "@/components/plan/SwapsImpact";

import { IDS, makePlan, makeBareSwap, makeSwap } from "../fixtures";

const noop = (): void => undefined;

describe("SwapsImpact", () => {
  it("labels a transport swap as calculated with weekly and yearly kg", () => {
    render(<SwapsImpact swaps={[makePlan().swaps[0]!]} committed={new Set()} onToggle={noop} />);

    expect(screen.getByText("Calculated")).toBeVisible();
    expect(screen.getByText("Saves 8.1 kg CO₂e a week (421 kg a year)")).toBeVisible();
    expect(
      screen.getByText(/60 km a week: Petrol car 0\.164 → Metro or tram 0\.029/u),
    ).toBeVisible();
  });

  it("labels a non-transport swap as an AI estimate with its basis", () => {
    render(<SwapsImpact swaps={[makeSwap()]} committed={new Set()} onToggle={noop} />);

    expect(screen.getByText("AI estimate")).toBeVisible();
    expect(screen.getByText("Saves 2.5 kg CO₂e a week (130 kg a year)")).toBeVisible();
    expect(screen.getByText("Four meals a week on induction")).toBeVisible();
  });

  it("shows no impact line when the swap has no estimate", () => {
    const bare = makeBareSwap();
    render(<SwapsImpact swaps={[bare]} committed={new Set()} onToggle={noop} />);

    expect(screen.queryByText("Calculated")).not.toBeInTheDocument();
    expect(screen.queryByText("AI estimate")).not.toBeInTheDocument();
  });

  it("reports a negative saving as an increase instead of hiding it", () => {
    const worse = makeSwap({
      id: IDS.swapTransport,
      category: "transport",
      current: "Metro",
      alternative: "Petrol car",
      estimatedKgCo2ePerWeek: undefined,
      estimateBasis: undefined,
      transport: { fromMode: "metro", toMode: "car-petrol", kmPerWeek: 100 },
    });
    render(<SwapsImpact swaps={[worse]} committed={new Set()} onToggle={noop} />);

    expect(screen.getByText("Adds 13.5 kg CO₂e a week")).toBeVisible();
  });

  it("gives every commit checkbox a unique accessible name", () => {
    render(<SwapsImpact swaps={makePlan().swaps} committed={new Set()} onToggle={noop} />);

    expect(
      screen.getByRole("checkbox", { name: "I'll make this swap: Metro commute" }),
    ).toBeVisible();
    expect(
      screen.getByRole("checkbox", { name: "I'll make this swap: Induction hob" }),
    ).toBeVisible();
  });

  it("reflects committed swaps as checked and reports toggles by id", async () => {
    const onToggle = vi.fn();
    const user = userEvent.setup();
    render(
      <SwapsImpact
        swaps={makePlan().swaps}
        committed={new Set([IDS.swapCooking])}
        onToggle={onToggle}
      />,
    );

    expect(screen.getByRole("checkbox", { name: /Induction hob/u })).toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: /Metro commute/u }));

    expect(onToggle).toHaveBeenCalledExactlyOnceWith(IDS.swapTransport);
  });
});
