import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { SwapsImpact } from "@/components/plan/SwapsImpact";

import { IDS, makeBareSwap, makePlan, makeSwap, makeTransportSwap } from "../fixtures";

const noop = (): void => undefined;

describe("SwapsImpact", () => {
  it("labels a transport swap as calculated with weekly and yearly kg", () => {
    render(<SwapsImpact swaps={[makeTransportSwap()]} committed={new Set()} onToggle={noop} />);

    expect(screen.getByText("Calculated")).toBeVisible();
    expect(screen.getByText("9.7 kg CO₂e a week avoided (504 kg a year)")).toBeVisible();
    expect(
      screen.getByText(
        "72 km a week, 1 traveller: Petrol car 0.164 kg CO2e per vehicle-km → Metro or tram 0.029 kg CO2e per passenger-km",
      ),
    ).toBeVisible();
  });

  it("reads the swap heading as 'Swap X for Y' to screen readers", () => {
    render(<SwapsImpact swaps={[makeTransportSwap()]} committed={new Set()} onToggle={noop} />);

    expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(
      "Swap Driving a petrol car to work for Metro three days a week",
    );
  });

  it("says when a swap also takes local exhaust off the street", () => {
    render(<SwapsImpact swaps={[makeTransportSwap()]} committed={new Set()} onToggle={noop} />);

    expect(screen.getByText(/Also takes your exhaust \(particles and NO₂\)/u)).toBeVisible();
  });

  it("does not claim cleaner streets when the new mode still has exhaust", () => {
    const bus = makeTransportSwap({
      transport: { fromMode: "car-petrol", toMode: "bus", kmPerWeek: 72 },
    });
    render(<SwapsImpact swaps={[bus]} committed={new Set()} onToggle={noop} />);

    expect(screen.queryByText(/Also takes your exhaust/u)).not.toBeInTheDocument();
  });

  it("labels a non-transport swap as an AI estimate with its basis", () => {
    render(<SwapsImpact swaps={[makeSwap()]} committed={new Set()} onToggle={noop} />);

    expect(screen.getByText("AI estimate")).toBeVisible();
    expect(screen.getByText("9 kg CO₂e a week avoided (468 kg a year)")).toBeVisible();
    expect(screen.getByText("2 kg coal a night replaced by grid power.")).toBeVisible();
  });

  it("shows no impact line when the swap has no estimate", () => {
    render(<SwapsImpact swaps={[makeBareSwap()]} committed={new Set()} onToggle={noop} />);

    expect(screen.queryByText("Calculated")).not.toBeInTheDocument();
    expect(screen.queryByText("AI estimate")).not.toBeInTheDocument();
  });

  it("reports a negative saving as an increase instead of hiding it", () => {
    const worse = makeTransportSwap({
      current: "Metro",
      alternative: "Petrol car",
      transport: { fromMode: "metro", toMode: "car-petrol", kmPerWeek: 100 },
    });
    render(<SwapsImpact swaps={[worse]} committed={new Set()} onToggle={noop} />);

    expect(screen.getByText("13.5 kg CO₂e a week added (702 kg a year)")).toBeVisible();
  });

  it("gives every commit checkbox a unique accessible name", () => {
    render(<SwapsImpact swaps={makePlan().swaps} committed={new Set()} onToggle={noop} />);

    expect(
      screen.getByRole("checkbox", { name: "I'll make this swap: Metro three days a week" }),
    ).toBeVisible();
    expect(
      screen.getByRole("checkbox", { name: "I'll make this swap: Electric oil heater" }),
    ).toBeVisible();
  });

  it("reflects committed swaps as checked and reports toggles by id", async () => {
    const onToggle = vi.fn();
    const user = userEvent.setup();
    render(
      <SwapsImpact
        swaps={makePlan().swaps}
        committed={new Set([IDS.swapHeating])}
        onToggle={onToggle}
      />,
    );

    expect(screen.getByRole("checkbox", { name: /Electric oil heater/u })).toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: /Metro three days a week/u }));

    expect(onToggle).toHaveBeenCalledExactlyOnceWith(IDS.swapTransport);
  });
});
