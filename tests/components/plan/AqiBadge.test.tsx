import { render, screen } from "@testing-library/react";

import { AqiBadge } from "@/components/plan/AqiBadge";

describe("AqiBadge", () => {
  it.each([
    [30, "Good"],
    [80, "Moderate"],
    [120, "Unhealthy for sensitive groups"],
    [180, "Unhealthy"],
    [250, "Very unhealthy"],
    [400, "Hazardous"],
  ])("labels AQI %i as %s in text", (usAqi, label) => {
    render(<AqiBadge usAqi={usAqi} />);

    expect(screen.getByText(label)).toBeVisible();
  });
});
