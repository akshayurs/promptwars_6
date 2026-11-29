import { render, screen } from "@testing-library/react";

import { Alert } from "@/components/ui/Alert";

describe("Alert", () => {
  it("announces errors assertively with the alert role", () => {
    render(<Alert tone="error">Something broke</Alert>);

    expect(screen.getByRole("alert")).toHaveTextContent("Something broke");
  });

  it.each(["info", "success", "warning"] as const)("uses the status role for %s", (tone) => {
    render(<Alert tone={tone}>Heads up</Alert>);

    expect(screen.getByRole("status")).toHaveTextContent("Heads up");
  });

  it("drops the live role when nested in another live region", () => {
    render(
      <Alert tone="error" live={false}>
        Quiet
      </Alert>,
    );

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText("Quiet")).toBeVisible();
  });

  it("shows an optional title and a decorative glyph hidden from assistive tech", () => {
    render(
      <Alert tone="success" title="Saved">
        All done
      </Alert>,
    );

    expect(screen.getByText("Saved")).toBeVisible();
    expect(screen.getByText("✓")).toHaveAttribute("aria-hidden", "true");
  });

  it("omits the title when none is given and accepts extra classes", () => {
    render(
      <Alert tone="info" className="mb-4">
        Plain
      </Alert>,
    );

    expect(screen.getByRole("status")).toHaveClass("mb-4");
    expect(screen.getByRole("status").querySelector("p")).toBeNull();
  });
});
