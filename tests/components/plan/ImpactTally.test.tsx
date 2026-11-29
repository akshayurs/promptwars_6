import { render, screen } from "@testing-library/react";

import { ImpactTally } from "@/components/plan/ImpactTally";

import { IDS, makePlan } from "../fixtures";

describe("ImpactTally", () => {
  it("prompts the household to tick items when nothing is committed", () => {
    render(<ImpactTally plan={makePlan()} committed={new Set()} />);

    expect(screen.getByText(/Tick the swaps and indoor fixes you will do/u)).toBeVisible();
    expect(screen.queryByText(/kg CO₂e a year avoided/u)).not.toBeInTheDocument();
  });

  it("totals calculated savings for a committed transport swap", () => {
    render(<ImpactTally plan={makePlan()} committed={new Set([IDS.swapTransport])} />);

    expect(screen.getByText("421 kg CO₂e a year avoided")).toBeVisible();
    expect(
      screen.getByText(/8\.1 kg a week calculated from published emission factors\./u),
    ).toBeVisible();
    expect(screen.queryByText(/estimated by AI/u)).not.toBeInTheDocument();
  });

  it("adds the AI-estimated part when an estimated swap is committed", () => {
    render(
      <ImpactTally plan={makePlan()} committed={new Set([IDS.swapTransport, IDS.swapCooking])} />,
    );

    expect(screen.getByText("551 kg CO₂e a year avoided")).toBeVisible();
    expect(screen.getByText(/, plus 2\.5 kg a week estimated by AI/u)).toBeVisible();
    expect(screen.getByText(/not driving a petrol car for 3360 km/u)).toBeVisible();
  });

  it("uses the singular for one chosen indoor fix", () => {
    render(<ImpactTally plan={makePlan()} committed={new Set([IDS.hackSeal])} />);

    expect(screen.getByText(/1 indoor fix chosen/u)).toBeVisible();
  });

  it("uses the plural for several chosen indoor fixes", () => {
    render(<ImpactTally plan={makePlan()} committed={new Set([IDS.hackSeal, IDS.hackCook])} />);

    expect(screen.getByText(/2 indoor fixes chosen/u)).toBeVisible();
  });

  it("announces updates through a polite status region", () => {
    render(<ImpactTally plan={makePlan()} committed={new Set()} />);

    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
  });
});
