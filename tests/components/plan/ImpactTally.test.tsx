import { render, screen } from "@testing-library/react";

import { ImpactTally } from "@/components/plan/ImpactTally";

import { IDS, makePlan, makeTransportSwap } from "../fixtures";

describe("ImpactTally", () => {
  it("prompts the household to tick items when nothing is committed", () => {
    render(<ImpactTally plan={makePlan()} committed={new Set()} />);

    expect(screen.getByText(/Tick the swaps and indoor fixes you will do/u)).toBeVisible();
    expect(screen.queryByText(/kg CO₂e a year avoided/u)).not.toBeInTheDocument();
  });

  it("totals calculated savings for a committed transport swap", () => {
    render(<ImpactTally plan={makePlan()} committed={new Set([IDS.swapTransport])} />);

    expect(screen.getByText("504 kg CO₂e a year avoided")).toBeVisible();
    expect(
      screen.getByText(/Calculated from published emission factors .* 3073 km in a petrol car\./u),
    ).toBeVisible();
    expect(screen.queryByText(/estimated by AI/u)).not.toBeInTheDocument();
  });

  it("keeps the AI-estimated part on its own line, never in the headline", () => {
    render(
      <ImpactTally plan={makePlan()} committed={new Set([IDS.swapTransport, IDS.swapHeating])} />,
    );

    expect(screen.getByText("504 kg CO₂e a year avoided")).toBeVisible();
    expect(
      screen.getByText("Plus about 468 kg a year avoided by home changes, estimated by AI."),
    ).toBeVisible();
  });

  it("shows a zero calculated total without a car comparison when only estimates are chosen", () => {
    render(<ImpactTally plan={makePlan()} committed={new Set([IDS.swapHeating])} />);

    expect(screen.getByText("0 kg CO₂e a year avoided")).toBeVisible();
    expect(screen.queryByText(/in a petrol car/u)).not.toBeInTheDocument();
  });

  it("says choices add emissions when the calculated total is negative", () => {
    const worse = makeTransportSwap({
      transport: { fromMode: "metro", toMode: "car-petrol", kmPerWeek: 100 },
    });
    render(
      <ImpactTally
        plan={{ ...makePlan(), swaps: [worse] }}
        committed={new Set([IDS.swapTransport])}
      />,
    );

    expect(screen.getByText("702 kg CO₂e a year added")).toBeVisible();
    expect(screen.getByText(/adding as much as 4280 km in a petrol car\./u)).toBeVisible();
  });

  it("uses the singular for one chosen indoor fix", () => {
    render(<ImpactTally plan={makePlan()} committed={new Set([IDS.hackBoxFan])} />);

    expect(screen.getByText(/1 indoor fix chosen/u)).toBeVisible();
  });

  it("uses the plural for several chosen indoor fixes", () => {
    render(
      <ImpactTally plan={makePlan()} committed={new Set([IDS.hackBoxFan, IDS.hackMopping])} />,
    );

    expect(screen.getByText(/2 indoor fixes chosen/u)).toBeVisible();
  });

  it("explains CO₂e and links to the methodology", () => {
    render(<ImpactTally plan={makePlan()} committed={new Set()} />);

    expect(screen.getByText(/CO₂e \(carbon dioxide equivalent\)/u)).toBeVisible();
    expect(screen.getByRole("link", { name: "How we calculate" })).toHaveAttribute(
      "href",
      "/methodology#emissions",
    );
  });

  it("announces updates through a polite status region", () => {
    render(<ImpactTally plan={makePlan()} committed={new Set()} />);

    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
  });
});
