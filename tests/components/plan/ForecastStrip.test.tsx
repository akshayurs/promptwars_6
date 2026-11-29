import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ForecastStrip } from "@/components/plan/ForecastStrip";
import type { HourlyAir } from "@/lib/schema/air";

import { makeHourly } from "../fixtures";

describe("ForecastStrip", () => {
  it("renders nothing without hourly data", () => {
    const { container } = render(<ForecastStrip hourly={[]} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing for a forecast with missing entries", () => {
    const { container } = render(<ForecastStrip hourly={new Array<HourlyAir>(1)} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("lists every hour with its WHO multiple in a table behind a disclosure", async () => {
    const user = userEvent.setup();
    render(<ForecastStrip hourly={makeHourly()} />);

    await user.click(screen.getByText("Hourly PM2.5 forecast table"));

    const table = screen.getByRole("table", { name: "Forecast PM2.5 by hour, local time" });
    expect(within(table).getAllByRole("row")).toHaveLength(25);
    expect(
      within(table).getByRole("columnheader", { name: "Times the WHO guideline" }),
    ).toBeVisible();
    const cleanest = within(table).getByRole("rowheader", { name: "13:00" }).closest("tr")!;
    expect(within(cleanest).getByRole("cell", { name: "70" })).toBeVisible();
    expect(within(cleanest).getByRole("cell", { name: "4.7×" })).toBeVisible();
  });

  it("labels the first and last forecast hours under the bars", () => {
    render(<ForecastStrip hourly={makeHourly()} />);

    expect(screen.getAllByText("16:00").length).toBeGreaterThan(0);
    expect(screen.getAllByText("15:00").length).toBeGreaterThan(0);
  });

  it("explains the bar colours and the WHO line in a legend", () => {
    const hourly = makeHourly()
      .slice(0, 3)
      .map((point, index) => ({ ...point, pm25: [10, 40, 90][index] ?? 0 }));
    render(<ForecastStrip hourly={hourly} />);

    const legend = screen.getByRole("list");
    expect(within(legend).getByText("Within the WHO guideline (15 µg/m³)")).toBeVisible();
    expect(within(legend).getByText("Above the guideline")).toBeVisible();
    expect(within(legend).getByText("Over 4× the guideline")).toBeVisible();
    expect(within(legend).getByText("Dashed line: WHO guideline")).toBeVisible();
    expect(within(legend).getByText("Dotted line: 4× the guideline")).toBeVisible();
  });

  it("leaves out the heavy-smog line when no hour comes near it", () => {
    const clean = makeHourly()
      .slice(0, 3)
      .map((point) => ({ ...point, pm25: 10 }));
    const { container } = render(<ForecastStrip hourly={clean} />);

    expect(container.querySelectorAll("line")).toHaveLength(1);
  });

  it("draws both the guideline and the heavy-smog line when smog is heavy", () => {
    const { container } = render(<ForecastStrip hourly={makeHourly()} />);

    expect(container.querySelectorAll("line")).toHaveLength(2);
  });
});
