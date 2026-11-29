import { render, screen, within } from "@testing-library/react";

import { RoutineList } from "@/components/plan/RoutineList";

import { IDS, makeHourly, makePlan, makeRoutineItem } from "../fixtures";

const MIDNIGHT = "2029-06-01T00:00";

describe("RoutineList", () => {
  it("starts at the current local hour and marks earlier times as tomorrow", () => {
    render(
      <RoutineList
        routine={makePlan().routine}
        hourly={makeHourly()}
        localNow="2029-06-01T12:30"
      />,
    );

    const items = screen.getAllByRole("listitem");
    expect(items.map((item) => item.querySelector("time")?.textContent)).toEqual([
      "14:00",
      "20:00",
      "07:00",
      "08:30",
    ]);
    expect(within(items[0]!).queryByText(/Tomorrow/u)).not.toBeInTheDocument();
    expect(within(items[2]!).getByText(/Tomorrow/u)).toBeVisible();
  });

  it("shows each block with its time, duration, action and reason", () => {
    render(<RoutineList routine={makePlan().routine} hourly={makeHourly()} localNow={MIDNIGHT} />);

    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(4);
    expect(within(items[0]!).getByText("07:00")).toBeVisible();
    expect(within(items[0]!).getByText("20 min")).toBeVisible();
    expect(within(items[0]!).getByText("Indoors")).toBeVisible();
    expect(within(items[0]!).getByText("Keep windows shut and run the purifier.")).toBeVisible();
    expect(within(items[0]!).getByText("Morning PM2.5 is high.")).toBeVisible();
  });

  it("says how much cleaner an outdoor hour is than the day's peak", () => {
    render(<RoutineList routine={[makeRoutineItem()]} hourly={makeHourly()} localNow={MIDNIGHT} />);

    expect(
      screen.getByText(/Forecast PM2\.5 then: 20 µg\/m³ — 90% less than the day's peak of 200/u),
    ).toBeVisible();
    expect(screen.getByText("Outdoors")).toBeVisible();
  });

  it("covers commute blocks too", () => {
    const commute = makePlan().routine[1]!;
    render(<RoutineList routine={[commute]} hourly={makeHourly()} localNow={MIDNIGHT} />);

    expect(screen.getByText("On the move")).toBeVisible();
    expect(screen.getByText(/30% less than the day's peak/u)).toBeVisible();
  });

  it("warns when an outdoor block sits at the day's peak", () => {
    const peakWalk = makeRoutineItem({ id: IDS.routineEvening, time: "20:00" });
    render(<RoutineList routine={[peakWalk]} hourly={makeHourly()} localNow={MIDNIGHT} />);

    expect(screen.getByText(/close to the day's peak; keep it short or move it/u)).toBeVisible();
  });

  it("gives indoor items no exposure note", () => {
    render(
      <RoutineList routine={[makePlan().routine[0]!]} hourly={makeHourly()} localNow={MIDNIGHT} />,
    );

    expect(screen.queryByText(/Forecast PM2\.5 then/u)).not.toBeInTheDocument();
  });

  it("gives outdoor items no exposure note when the forecast is empty", () => {
    render(<RoutineList routine={[makeRoutineItem()]} hourly={[]} localNow={MIDNIGHT} />);

    expect(screen.queryByText(/Forecast PM2\.5 then/u)).not.toBeInTheDocument();
  });
});
