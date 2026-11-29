import { render, screen } from "@testing-library/react";

import { CombustionSafety } from "@/components/plan/CombustionSafety";
import type { Intake } from "@/lib/schema/intake";

import { makeIntake } from "../fixtures";

const home = (overrides: Partial<Intake["home"]>): Intake["home"] => ({
  ...makeIntake().home,
  ...overrides,
});

describe("CombustionSafety", () => {
  it("warns about carbon monoxide when the home heats with coal", () => {
    render(<CombustionSafety home={home({ heating: "coal", cookingFuel: "lpg" })} />);

    expect(screen.getByText("Carbon monoxide safety")).toBeVisible();
    expect(screen.getByText(/\(Coal or charcoal \(angithi\)\)/u)).toBeVisible();
    expect(screen.getByText(/keep a window or flue open/u)).toBeVisible();
  });

  it("names both fires when the home also cooks on biomass", () => {
    render(<CombustionSafety home={home({ heating: "kerosene", cookingFuel: "biomass" })} />);

    expect(
      screen.getByText(/\(Kerosene heater; Wood, dung or crop residue \(chulha\)\)/u),
    ).toBeVisible();
  });

  it("says nothing for homes that burn no fuel indoors", () => {
    const { container } = render(
      <CombustionSafety home={home({ heating: "electric", cookingFuel: "lpg" })} />,
    );

    expect(container).toBeEmptyDOMElement();
  });
});
