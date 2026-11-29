import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";

import { NavigationMemory } from "@/components/NavigationMemory";
import { useHeadingFocus } from "@/components/useHeadingFocus";

const entry = (url: string): PerformanceEntry => ({
  name: url,
  entryType: "navigation",
  startTime: 0,
  duration: 0,
  toJSON: () => ({}),
});

const Page = (): ReactElement => {
  const ref = useHeadingFocus();
  return (
    <>
      <a href="#main">Skip to content</a>
      <h1 ref={ref} tabIndex={-1}>
        Page heading
      </h1>
    </>
  );
};

const heading = (): HTMLElement => screen.getByRole("heading", { name: "Page heading" });

const landedOn = (path: string): void => {
  vi.spyOn(performance, "getEntriesByType").mockReturnValue([entry(`http://localhost${path}`)]);
};

afterEach(() => {
  window.history.pushState({}, "", "/");
});

const Section = (): ReactElement => (
  <section id="emissions" tabIndex={-1} aria-label="Emissions">
    Section body
  </section>
);

describe("useHeadingFocus", () => {
  it("leaves focus alone on the page the browser loaded directly", () => {
    window.history.pushState({}, "", "/plan");
    landedOn("/plan");

    render(<Page />);

    expect(heading()).not.toHaveFocus();
  });

  it("focuses the heading after a client-side route change", () => {
    window.history.pushState({}, "", "/plan/summary");
    landedOn("/plan");

    render(<Page />);

    expect(heading()).toHaveFocus();
  });

  it("focuses the heading when the browser reports no navigation entry", () => {
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([]);

    render(<Page />);

    expect(heading()).toHaveFocus();
  });

  it("keeps focusing on the landing route once the visitor has moved inside the app", () => {
    landedOn("/plan");
    window.history.pushState({}, "", "/plan/summary");
    const { rerender } = render(
      <NavigationMemory>
        <Page key="summary" />
      </NavigationMemory>,
    );

    window.history.pushState({}, "", "/plan");
    rerender(
      <NavigationMemory>
        <Page key="plan" />
      </NavigationMemory>,
    );

    expect(heading()).toHaveFocus();
  });

  it("does not remember navigation across separate page loads", () => {
    landedOn("/plan");
    window.history.pushState({}, "", "/plan");

    render(
      <NavigationMemory>
        <Page />
      </NavigationMemory>,
    );

    expect(heading()).not.toHaveFocus();
  });

  it("focuses the linked section, not the heading, when the address has a fragment", () => {
    window.history.pushState({}, "", "/methodology#emissions");
    landedOn("/plan");

    render(
      <>
        <Page />
        <Section />
      </>,
    );

    expect(screen.getByRole("region", { name: "Emissions" })).toHaveFocus();
    expect(heading()).not.toHaveFocus();
  });

  it("ignores a fragment that matches nothing on the page", () => {
    window.history.pushState({}, "", "/methodology#missing");
    landedOn("/plan");

    render(<Page />);

    expect(heading()).not.toHaveFocus();
  });

  it("keeps the restored scroll position after back or forward", () => {
    landedOn("/plan");
    window.history.pushState({}, "", "/plan/summary");
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    const { rerender } = render(
      <NavigationMemory>
        <Page key="summary" />
      </NavigationMemory>,
    );
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: false });

    window.dispatchEvent(new PopStateEvent("popstate"));
    rerender(
      <NavigationMemory>
        <Page key="back" />
      </NavigationMemory>,
    );

    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
    expect(heading()).toHaveFocus();
  });

  it("stops listening for back/forward once the layout unmounts", () => {
    const remove = vi.spyOn(window, "removeEventListener");
    const { unmount } = render(
      <NavigationMemory>
        <p>Body</p>
      </NavigationMemory>,
    );

    unmount();

    expect(remove).toHaveBeenCalledWith("popstate", expect.any(Function));
  });
});
