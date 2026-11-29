import { render, screen, within } from "@testing-library/react";

import { RoutineList } from "@/components/plan/RoutineList";
import type { ExerciseTime } from "@/lib/routine";
import type { HourlyAir } from "@/lib/schema/air";
import type { RoutineItem } from "@/lib/schema/plan";

import { makeAir, makeHourly, makePlan, makeRoutineItem } from "../fixtures";

const NOW = makeAir().current.time;

type ListOptions = { hourly?: HourlyAir[]; exerciseTime?: ExerciseTime };

const renderList = (
  routine: readonly RoutineItem[],
  { hourly = makeHourly(), exerciseTime = "early-morning" }: ListOptions = {},
): void => {
  render(
    <RoutineList routine={routine} hourly={hourly} localNow={NOW} exerciseTime={exerciseTime} />,
  );
};

const note = (): HTMLElement => screen.getByText(/Forecast PM2\.5 then/u);

describe("RoutineList", () => {
  it("starts at the current local hour and marks earlier times as tomorrow", () => {
    renderList(makePlan().routine);

    const items = screen.getAllByRole("listitem");
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent),
    ).toEqual([
      "20:00 Seal the bedroom",
      "07:00 Indoor yoga",
      "08:30 Metro to work",
      "13:00 Walk at the cleanest hour",
    ]);
    expect(within(items[0]!).queryByText(/Tomorrow/u)).not.toBeInTheDocument();
    expect(within(items[1]!).getByText(/Tomorrow/u)).toBeVisible();
  });

  it("puts each block's time in its heading, with duration, setting, action and reason", () => {
    renderList(makePlan().routine);

    const heading = screen.getByRole("heading", { level: 3, name: "20:00 Seal the bedroom" });
    const item = heading.closest("li")!;
    expect(within(item).getByText(/30 min/u)).toBeVisible();
    expect(within(item).getByText("Indoors")).toBeVisible();
    expect(within(item).getByText("Close windows and run the purifier.")).toBeVisible();
    expect(within(item).getByText("The evening peak is the smokiest time.")).toBeVisible();
  });

  it("compares an outdoor hour with the household's usual outing", () => {
    renderList([makeRoutineItem()]);

    expect(note()).toHaveTextContent(
      "Forecast PM2.5 then: 70 µg/m³, 60% less than your usual early-morning outing (175 µg/m³).",
    );
    expect(screen.getByText("Outdoors")).toBeVisible();
  });

  it("compares with the day's smokiest hour when the household has no usual outing", () => {
    renderList([makeRoutineItem()], { exerciseTime: "none" });

    expect(note()).toHaveTextContent("68% less than the day's smokiest hour (220 µg/m³)");
  });

  it("covers commute blocks too", () => {
    renderList([makePlan().routine[2]!]);

    expect(screen.getByText("On the move")).toBeVisible();
    expect(note()).toHaveTextContent("9% less than your usual early-morning outing");
  });

  it("warns when an outdoor block is dirtier than the usual outing", () => {
    renderList([makeRoutineItem({ time: "20:00" })]);

    expect(note()).toHaveTextContent(
      "dirtier than your usual early-morning outing (175 µg/m³); keep it short or move it",
    );
  });

  it("says when an outdoor block is about the same as the usual outing", () => {
    renderList([makeRoutineItem({ time: "06:00" })]);

    expect(note()).toHaveTextContent("about the same as your usual early-morning outing");
  });

  it("gives indoor items no exposure note", () => {
    renderList([makePlan().routine[0]!]);

    expect(screen.queryByText(/Forecast PM2\.5 then/u)).not.toBeInTheDocument();
  });

  it("gives outdoor items no exposure note when the forecast is empty", () => {
    renderList([makeRoutineItem()], { hourly: [] });

    expect(screen.queryByText(/Forecast PM2\.5 then/u)).not.toBeInTheDocument();
  });

  it("renders model text as inert text, never as markup", () => {
    const { container } = render(
      <RoutineList
        routine={[
          makeRoutineItem({
            title: '<img src="x" onerror="alert(1)">',
            why: "<script>alert(1)</script>",
          }),
        ]}
        hourly={makeHourly()}
        localNow={NOW}
        exerciseTime="none"
      />,
    );

    expect(screen.getByText('<img src="x" onerror="alert(1)">', { exact: false })).toBeVisible();
    expect(screen.getByText("<script>alert(1)</script>")).toBeVisible();
    expect(container.querySelector("img, script")).toBeNull();
  });
});
