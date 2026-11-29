import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { PurifierSizer } from "@/components/plan/PurifierSizer";

describe("PurifierSizer", () => {
  it("sizes a default 12 m² bedroom for five air changes an hour", () => {
    render(<PurifierSizer />);

    expect(
      screen.getByText(/at least 162 m³\/h \(95 CFM\).*this 32 m³ room, as AHAM recommends/u),
    ).toBeVisible();
  });

  it("recalculates when the area changes", async () => {
    const user = userEvent.setup();
    render(<PurifierSizer />);

    const area = screen.getByRole("spinbutton", { name: "Floor area (m²)" });
    await user.clear(area);
    await user.type(area, "20");

    expect(screen.getByText(/at least 270 m³\/h/u)).toBeVisible();
  });

  it("recalculates when the ceiling height changes", async () => {
    const user = userEvent.setup();
    render(<PurifierSizer />);

    const ceiling = screen.getByRole("spinbutton", { name: "Ceiling height (m)" });
    await user.clear(ceiling);
    await user.type(ceiling, "3");

    expect(screen.getByText(/at least 180 m³\/h/u)).toBeVisible();
  });

  it.each([
    ["Floor area (m²)", "2"],
    ["Floor area (m²)", "500"],
    ["Floor area (m²)", ""],
    ["Ceiling height (m)", "1"],
    ["Ceiling height (m)", "9"],
  ])("asks for a value in range when %s is %j", async (label, value) => {
    const user = userEvent.setup();
    render(<PurifierSizer />);

    const field = screen.getByRole("spinbutton", { name: label });
    await user.clear(field);
    if (value !== "") {
      await user.type(field, value);
    }

    expect(
      screen.getByText("Enter an area between 4 and 200 m² and a ceiling between 2 and 6 m."),
    ).toBeVisible();
  });
});
