import { render, screen } from "@testing-library/react";

import { ErrorReference } from "@/components/ui/ErrorReference";

describe("ErrorReference", () => {
  it("shows the digest as a quotable reference id", () => {
    render(<ErrorReference error={Object.assign(new Error("boom"), { digest: "abc123" })} />);

    expect(screen.getByText("abc123")).toBeVisible();
    expect(screen.getByText(/Reference id:/u)).toBeVisible();
  });

  it.each([
    ["a plain error", new Error("boom")],
    ["a non-string digest", Object.assign(new Error("boom"), { digest: 42 })],
    ["a non-error value", "boom"],
    ["null", null],
  ])("renders nothing for %s", (_name, error) => {
    const { container } = render(<ErrorReference error={error} />);

    expect(container).toBeEmptyDOMElement();
  });
});
