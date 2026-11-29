import { render, screen } from "@testing-library/react";

import { ErrorSummary } from "@/components/intake/ErrorSummary";

describe("ErrorSummary", () => {
  it("renders nothing when there is nothing to report", () => {
    const { container } = render(<ErrorSummary errors={{}} message="" />);

    expect(container).toBeEmptyDOMElement();
  });

  it("uses a generic title and links each issue to its field id", () => {
    render(
      <ErrorSummary
        errors={{ "household.adults": "Add one adult", "travel.commuteKm": "Enter distance" }}
        message=""
      />,
    );

    const alert = screen.getByRole("alert");
    expect(alert).toHaveAccessibleName("Please fix the following");
    expect(alert).toHaveAttribute("tabindex", "-1");
    expect(screen.getByRole("link", { name: "Add one adult" })).toHaveAttribute(
      "href",
      "#intake-household-adults",
    );
    expect(screen.getByRole("link", { name: "Enter distance" })).toHaveAttribute(
      "href",
      "#intake-travel-commuteKm",
    );
  });

  it("shows a message alone without an empty list", () => {
    render(<ErrorSummary errors={{}} message="Network error" />);

    expect(screen.getByRole("alert")).toHaveAccessibleName("Network error");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
