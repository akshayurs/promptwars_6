import { render, screen } from "@testing-library/react";

import { NavLink } from "@/components/NavLink";

const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

describe("NavLink", () => {
  it("marks the link for the current page", () => {
    nav.pathname = "/plan";
    render(<NavLink href="/plan">Today&apos;s plan</NavLink>);

    expect(screen.getByRole("link", { name: "Today's plan" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("does not mark links for other pages", () => {
    nav.pathname = "/plan/summary";
    render(<NavLink href="/plan">Today&apos;s plan</NavLink>);

    expect(screen.getByRole("link", { name: "Today's plan" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "Today's plan" })).toHaveAttribute("href", "/plan");
  });
});
