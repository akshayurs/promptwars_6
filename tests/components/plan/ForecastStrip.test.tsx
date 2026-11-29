import { render, screen, within } from "@testing-library/react";

import { ForecastStrip } from "@/components/plan/ForecastStrip";
import type { HourlyAir } from "@/lib/schema/air";

import { makeHourly } from "../fixtures";

describe("ForecastStrip", () => {
  it("renders nothing without hourly data", () => {
    const { container } = render(<ForecastStrip hourly={[]} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("lists every hour in an accessible table", () => {
    render(<ForecastStrip hourly={makeHourly()} />);

    const table = screen.getByRole("table", { name: "Forecast PM2.5 by hour, local time" });
    expect(within(table).getAllByRole("row")).toHaveLength(25);
    expect(within(table).getByRole("cell", { name: "13:00" })).toBeInTheDocument();
    expect(within(table).getAllByRole("cell", { name: "20" })).toHaveLength(2);
  });

  it("labels the first and last forecast hours under the bars", () => {
    render(<ForecastStrip hourly={makeHourly()} />);

    expect(screen.getAllByText("00:00").length).toBeGreaterThan(0);
    expect(screen.getAllByText("23:00").length).toBeGreaterThan(0);
  });

  it("colours bars by how far they exceed the WHO guideline", () => {
    const hourly = makeHourly().map((point, index) => ({
      ...point,
      pm25: [10, 40, 90][index] ?? 10,
    }));
    const { container } = render(<ForecastStrip hourly={hourly.slice(0, 3)} />);

    const classes = [...container.querySelectorAll("rect")].map((rect) =>
      rect.getAttribute("class"),
    );
    expect(classes).toEqual(["fill-success/80", "fill-warning/70", "fill-danger/70"]);
  });

  it("keeps a minimum bar height for zero concentrations", () => {
    const hourly = makeHourly()
      .slice(0, 2)
      .map((point) => ({ ...point, pm25: 0 }));
    const { container } = render(<ForecastStrip hourly={hourly} />);

    const heights = [...container.querySelectorAll("rect")].map((rect) =>
      rect.getAttribute("height"),
    );
    expect(heights).toEqual(["3", "3"]);
  });
  it("renders nothing for a forecast with missing entries", () => {
    const { container } = render(<ForecastStrip hourly={new Array<HourlyAir>(1)} />);

    expect(container).toBeEmptyDOMElement();
  });
});
