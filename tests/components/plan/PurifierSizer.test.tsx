import { act, fireEvent, render, screen } from "@testing-library/react";

import { PurifierSizer } from "@/components/plan/PurifierSizer";

const renderSizer = (rooms = 3, purifiers = 0): void => {
  render(<PurifierSizer rooms={rooms} purifiers={purifiers} pm25={87.3} />);
};

const field = (name: string): HTMLElement => screen.getByRole("textbox", { name });
const status = (): HTMLElement => screen.getByRole("status");

// Fake timers make the 600 ms announcement delay exact instead of racing a real clock; typing is
// a change event so no user-event timers are involved.
const useFakeClock = (): void => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
};

const wait = (ms: number): void => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

const retype = (name: string, value: string): void => {
  fireEvent.change(field(name), { target: { value } });
};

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

  it("announces the new size only once typing has paused for 600 ms", () => {
    useFakeClock();
    renderSizer();

    retype("Floor area (m²)", "20");
    wait(599);
    expect(status()).toHaveTextContent(/at least 162 m³ an hour/u);
    wait(1);
    expect(status()).toHaveTextContent(/at least 270 m³ an hour/u);
  });

  it("recalculates when the ceiling height changes", () => {
    useFakeClock();
    renderSizer();

    retype("Ceiling height (m)", "3");
    wait(600);

    expect(status()).toHaveTextContent(/at least 180 m³ an hour/u);
  });

  it.each([
    ["Floor area (m²)", "2", "Floor area: Enter a number from 4 to 200 m²."],
    ["Floor area (m²)", "500", "Floor area: Enter a number from 4 to 200 m²."],
    ["Floor area (m²)", "", "Floor area: Enter a number from 4 to 200 m²."],
    ["Floor area (m²)", "abc", "Floor area: Enter a number from 4 to 200 m²."],
    ["Floor area (m²)", "12,5", "Floor area: Enter a number from 4 to 200 m²."],
    ["Ceiling height (m)", "1", "Ceiling height: Enter a number from 2 to 6 m."],
    ["Ceiling height (m)", "9", "Ceiling height: Enter a number from 2 to 6 m."],
  ])("names %s as the field to fix when it is %j", (label, value, message) => {
    useFakeClock();
    renderSizer();

    retype(label, value);
    wait(600);

    expect(field(label)).toBeInvalid();
    expect(field(label)).toHaveAccessibleDescription(message.split(": ")[1]!.slice(0, -1));
    expect(status()).toHaveTextContent(`${message} Then the purifier you need appears here.`);
  });

  it("names both fields when both are out of range", () => {
    useFakeClock();
    renderSizer();

    retype("Floor area (m²)", "1");
    retype("Ceiling height (m)", "1");
    wait(600);

    expect(status()).toHaveTextContent(
      "Floor area: Enter a number from 4 to 200 m². Ceiling height: Enter a number from 2 to 6 m.",
    );
  });

  it.each([
    ["1e2", "1350 m³ an hour"],
    [" 12 ", "162 m³ an hour"],
  ])("accepts %j as a number the way the browser reads it", (value, cadr) => {
    useFakeClock();
    renderSizer();

    retype("Floor area (m²)", value);
    wait(600);

    expect(status()).toHaveTextContent(new RegExp(`at least ${cadr}`, "u"));
  });
});
