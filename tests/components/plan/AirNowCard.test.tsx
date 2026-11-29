import { render, screen, within } from "@testing-library/react";

import { AirNowCard } from "@/components/plan/AirNowCard";

import { makeAir } from "../fixtures";

const withCurrent = (current: Partial<ReturnType<typeof makeAir>["current"]>) => {
  const air = makeAir();
  return { ...air, current: { ...air.current, ...current } };
};

describe("AirNowCard", () => {
  it("shows the AQI number with a text category label, not colour alone", () => {
    render(<AirNowCard air={makeAir()} />);

    const heading = screen.getByRole("heading", { level: 2, name: /US AQI 168/u });
    expect(within(heading).getByText("Unhealthy")).toBeVisible();
    expect(screen.getByText(/Everyone should limit long or heavy outdoor exertion/u)).toBeVisible();
  });

  it("states PM2.5 as a multiple of the WHO guideline", () => {
    render(<AirNowCard air={makeAir()} />);

    expect(screen.getByText("112 µg/m³ (7.5× WHO 15)")).toBeVisible();
    expect(screen.getByText("PM2.5 (fine particles)")).toBeVisible();
  });

  it("warns about stagnant air when wind is calm and the mixing layer shallow", () => {
    render(<AirNowCard air={makeAir()} />);

    expect(screen.getByText("Stagnant air")).toBeVisible();
    expect(screen.getByText(/trapping smog near the ground/u)).toBeVisible();
  });

  it("omits the stagnation alert when the wind is strong", () => {
    render(<AirNowCard air={makeAir({ current: withCurrent({ windKmh: 20 }).current })} />);

    expect(screen.queryByText("Stagnant air")).not.toBeInTheDocument();
  });

  it("lists the cleanest and smokiest outdoor windows", () => {
    render(<AirNowCard air={makeAir()} />);

    expect(screen.getByText("Cleanest time to be outdoors")).toBeVisible();
    expect(screen.getByText("13:00–15:00 · about 20 µg/m³")).toBeVisible();
    expect(screen.getByText("19:00–21:00 · about 175 µg/m³")).toBeVisible();
  });

  it("omits the windows and forecast when there is no hourly data", () => {
    render(<AirNowCard air={makeAir({ hourly: [] })} />);

    expect(screen.queryByText("Cleanest time to be outdoors")).not.toBeInTheDocument();
    expect(screen.queryByText("Hourly PM2.5 forecast table")).not.toBeInTheDocument();
  });

  it("credits the data source and local time", () => {
    render(<AirNowCard air={makeAir()} />);

    expect(
      screen.getByText(
        /Source: Open-Meteo \(CAMS air quality, weather models\)\. Local time 12:00/u,
      ),
    ).toBeVisible();
    expect(screen.getByText(/Asia\/Kolkata/u)).toBeVisible();
  });

  it("shows a dash for wind and temperature the provider did not report", () => {
    render(
      <AirNowCard
        air={makeAir({ current: withCurrent({ windKmh: null, temperatureC: null }).current })}
      />,
    );

    expect(screen.getAllByText("–")).toHaveLength(2);
  });

  it("shows wind and temperature with units when reported", () => {
    render(<AirNowCard air={makeAir()} />);

    expect(screen.getByText("3 km/h")).toBeVisible();
    expect(screen.getByText("7 °C")).toBeVisible();
  });

  it("renders the actions slot next to the headline", () => {
    render(<AirNowCard air={makeAir()} actions={<button type="button">Refresh</button>} />);

    expect(screen.getByRole("button", { name: "Refresh" })).toBeVisible();
  });
});
