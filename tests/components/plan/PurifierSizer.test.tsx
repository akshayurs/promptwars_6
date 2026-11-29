import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { PurifierSizer } from "@/components/plan/PurifierSizer";

const renderSizer = (rooms = 3, purifiers = 0): void => {
  render(<PurifierSizer rooms={rooms} purifiers={purifiers} pm25={87.3} />);
};

const field = (name: string): HTMLElement => screen.getByRole("textbox", { name });

describe("PurifierSizer", () => {
  it("sizes a default 12 m² bedroom for five air changes an hour, in plain words", () => {
    renderSizer();

    expect(screen.getByRole("status")).toHaveTextContent(
      /clean-air delivery rate \(CADR.*at least 162 m³ an hour \(95 CFM, cubic feet per minute\).*this 32 m³ room, as AHAM, the US appliance makers' association/u,
    );
  });

  it("relates the advice to the household's rooms, purifiers and outdoor PM2.5", () => {
    renderSizer();

    expect(
      screen.getByText(
        /Outdoor PM2\.5 is 87\.3 µg\/m³ now\. Your home has 3 rooms and 0 purifiers, so 3 rooms still need one\./u,
      ),
    ).toBeVisible();
  });

  it.each([
    [2, 1, "2 rooms and 1 purifier, so 1 room still needs one"],
    [1, 2, "1 room and 2 purifiers, so every room can have one"],
  ])("words %i rooms with %i purifiers correctly", (rooms, purifiers, text) => {
    renderSizer(rooms, purifiers);

    expect(screen.getByText(new RegExp(text, "u"))).toBeVisible();
  });

  it("uses text inputs with a decimal keypad instead of spinners", () => {
    renderSizer();

    expect(field("Floor area (m²)")).toHaveAttribute("inputmode", "decimal");
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
  });

  it("announces the new size once typing settles", async () => {
    const user = userEvent.setup();
    renderSizer();

    await user.clear(field("Floor area (m²)"));
    await user.type(field("Floor area (m²)"), "20");

    expect(await screen.findByText(/at least 270 m³ an hour/u)).toBeVisible();
  });

  it("recalculates when the ceiling height changes", async () => {
    const user = userEvent.setup();
    renderSizer();

    await user.clear(field("Ceiling height (m)"));
    await user.type(field("Ceiling height (m)"), "3");

    expect(await screen.findByText(/at least 180 m³ an hour/u)).toBeVisible();
  });

  it.each([
    ["Floor area (m²)", "2", "Enter a number from 4 to 200 m²"],
    ["Floor area (m²)", "500", "Enter a number from 4 to 200 m²"],
    ["Floor area (m²)", "", "Enter a number from 4 to 200 m²"],
    ["Ceiling height (m)", "1", "Enter a number from 2 to 6 m"],
    ["Ceiling height (m)", "9", "Enter a number from 2 to 6 m"],
  ])("marks %s invalid when it is %j", async (label, value, message) => {
    const user = userEvent.setup();
    renderSizer();

    await user.clear(field(label));
    if (value !== "") {
      await user.type(field(label), value);
    }

    expect(field(label)).toBeInvalid();
    expect(field(label)).toHaveAccessibleDescription(message);
    expect(
      await screen.findByText("Fix the highlighted size to see the purifier you need."),
    ).toBeVisible();
  });
});
