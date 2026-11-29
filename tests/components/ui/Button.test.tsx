import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { Button } from "@/components/ui/Button";

describe("Button", () => {
  it("is a non-submitting button by default and runs its click handler", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(<Button onClick={onClick}>Go</Button>);

    await user.click(screen.getByRole("button", { name: "Go" }));

    expect(screen.getByRole("button", { name: "Go" })).toHaveAttribute("type", "button");
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it.each(["primary", "secondary", "ghost", "danger"] as const)(
    "renders the %s variant",
    (variant) => {
      render(<Button variant={variant}>Go</Button>);

      expect(screen.getByRole("button", { name: "Go" })).toBeVisible();
    },
  );

  it("stays focusable but inert while busy and shows the busy label", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(
      <Button busy busyLabel="Saving…" onClick={onClick}>
        Save
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Saving…" });
    await user.click(button);

    expect(onClick).not.toHaveBeenCalled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toBeEnabled();
  });

  it("uses a default busy label", () => {
    render(<Button busy>Save</Button>);

    expect(screen.getByRole("button", { name: "Working…" })).toBeVisible();
  });

  it("does not let callers override the busy state", () => {
    render(
      <Button busy aria-disabled={false}>
        Save
      </Button>,
    );

    expect(screen.getByRole("button")).toHaveAttribute("aria-disabled", "true");
  });

  it("passes aria-disabled through when not busy and works without a click handler", async () => {
    const user = userEvent.setup();
    render(<Button aria-disabled>Save</Button>);

    await user.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("button", { name: "Save" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("button", { name: "Save" })).not.toHaveAttribute("aria-busy");
  });

  it("submits its form when typed as submit", async () => {
    const onSubmit = vi.fn((event: React.SyntheticEvent) => {
      event.preventDefault();
    });
    const user = userEvent.setup();
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit">Send</Button>
      </form>,
    );

    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
