import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";

import { AirNowCard } from "@/components/plan/AirNowCard";
import { summarizeAir } from "@/lib/air/describe";
import type { AirSnapshot, CurrentAir } from "@/lib/schema/air";

import { makeAir } from "../fixtures";

const withCurrent = (current: Partial<CurrentAir>): AirSnapshot => {
  const air = makeAir();
  return { ...air, current: { ...air.current, ...current } };
};

const renderCard = (air: AirSnapshot = makeAir(), actions?: ReactNode): void => {
  render(
    <AirNowCard
      air={air}
      summary={summarizeAir(air)}
      {...(actions === undefined ? {} : { actions })}
    />,
  );
};

describe("AirNowCard", () => {
  it("shows the AQI number with a text category label, not colour alone", () => {
    renderCard();

    const heading = screen.getByRole("heading", { level: 2, name: /US AQI 228/u });
    expect(within(heading).getByText("Very unhealthy")).toBeVisible();
    expect(screen.getByText(/sensitive groups stay indoors/u)).toBeVisible();
  });

  it("expands AQI in plain language with the scale's ends", () => {
    renderCard();

    expect(screen.getByText("AQI")).toHaveAttribute("title", "Air Quality Index");
    expect(
      screen.getByText(/runs from 0 to 50 \(good\) up to 301 and above \(hazardous\)/u),
    ).toBeVisible();
  });

  it("states each pollutant as a multiple of its WHO guideline for the current hour", () => {
    renderCard();

    expect(screen.getByText("PM2.5 (fine particles)")).toBeVisible();
    expect(screen.getByText("87.3 µg/m³, 5.8× WHO (15)")).toBeVisible();
    expect(screen.getByText("89.2 µg/m³, 2× WHO (45)")).toBeVisible();
    expect(screen.getByText("63.6 µg/m³, 2.5× WHO (25)")).toBeVisible();
    expect(screen.getByText("127 µg/m³, 1.3× WHO (100)")).toBeVisible();
    expect(screen.getByText("Carbon monoxide")).toBeVisible();
    expect(screen.getByText("1050 µg/m³, 0.3× WHO (4000)")).toBeVisible();
    expect(screen.getByText(/this hour's level with the WHO 24-hour guideline/u)).toBeVisible();
  });

  it("shows the weather that traps smog, mixing-layer height included", () => {
    renderCard();

    expect(screen.getByText("3.1 km/h")).toBeVisible();
    expect(screen.getByText("12.5 °C")).toBeVisible();
    expect(screen.getByText("62 %")).toBeVisible();
    expect(screen.getByText("Mixing layer (how high smog can spread)")).toBeVisible();
    expect(screen.getByText("180 m")).toBeVisible();
  });

  it("says a reading the provider did not report is not available", () => {
    renderCard(
      withCurrent({ windKmh: null, temperatureC: null, humidity: null, boundaryLayerM: null }),
    );

    expect(screen.getAllByText("Not available")).toHaveLength(4);
  });

  it("warns about stagnant air when wind is calm and the mixing layer shallow", () => {
    renderCard();

    expect(screen.getByText("Stagnant air")).toBeVisible();
    expect(screen.getByText(/trapping smog near the ground/u)).toBeVisible();
  });

  it("omits the stagnation alert when the wind is strong", () => {
    renderCard(withCurrent({ windKmh: 20 }));

    expect(screen.queryByText("Stagnant air")).not.toBeInTheDocument();
  });

  it("lists the cleanest and smokiest outdoor windows", () => {
    renderCard();

    expect(screen.getByText("Cleanest time to be outdoors")).toBeVisible();
    expect(screen.getByText("13:00–15:00 tomorrow · about 71 µg/m³")).toBeVisible();
    expect(screen.getByText("19:00–21:00 · about 205 µg/m³")).toBeVisible();
  });

  it("omits the windows and forecast when there is no hourly data", () => {
    renderCard(makeAir({ hourly: [] }));

    expect(screen.queryByText("Cleanest time to be outdoors")).not.toBeInTheDocument();
    expect(screen.queryByText("Hourly PM2.5 forecast table")).not.toBeInTheDocument();
  });

  it("credits the modelled source, says how fresh the data is and gives the local time", () => {
    renderCard();

    expect(
      screen.getByText(
        /Source: Open-Meteo \(CAMS air quality, weather models\), modelled for an area roughly 10 to 45 km across, not a street sensor\. Updated 1 hour ago\. Local time 16:00/u,
      ),
    ).toBeVisible();
    expect(screen.getByText(/Asia\/Kolkata/u)).toBeVisible();
  });

  it("renders the actions slot next to the headline", () => {
    renderCard(makeAir(), <button type="button">Refresh</button>);

    expect(screen.getByRole("button", { name: "Refresh" })).toBeVisible();
  });
});
