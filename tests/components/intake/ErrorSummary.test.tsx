import { render, screen } from "@testing-library/react";

import { ErrorSummary } from "@/components/intake/ErrorSummary";

describe("ErrorSummary", () => {
  it("renders nothing when there is nothing to report", () => {
    const { container } = render(<ErrorSummary errors={{}} message="" />);

    expect(container).toBeEmptyDOMElement();
  });

  it("uses a generic title and links each issue, named by its field, to the field id", () => {
    render(
      <ErrorSummary
        errors={{
          "household.adults": "Add one adult",
          "travel.commuteKm": "Enter distance",
          "place.label": "Too long",
        }}
        message=""
      />,
    );

    const alert = screen.getByRole("alert");
    expect(alert).toHaveAccessibleName("Please fix the following");
    expect(alert).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("link", { name: "Adults: Add one adult" })).toHaveAttribute(
      "href",
      "#intake-household-adults",
    );
    expect(
      screen.getByRole("link", { name: "Commute, one way (km): Enter distance" }),
    ).toHaveAttribute("href", "#intake-travel-commuteKm");
  });

  it("lists an issue no field shows as plain text, never a dead link", () => {
    render(<ErrorSummary errors={{ "place.label": "Too long" }} message="" />);

    expect(screen.getByText("Too long")).toBeVisible();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("forwards its ref so the form can move focus to it", () => {
    const ref = { current: null as HTMLDivElement | null };
    render(<ErrorSummary ref={ref} errors={{}} message="Network error" />);

    expect(ref.current).toBe(screen.getByRole("alert"));
  });

  it("shows a message alone without an empty list", () => {
    render(<ErrorSummary errors={{}} message="Network error" />);

    expect(screen.getByRole("alert")).toHaveAccessibleName("Network error");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
