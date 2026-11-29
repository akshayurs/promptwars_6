import { render, screen } from "@testing-library/react";
import type { ReactElement, RefObject } from "react";

const entry = (url: string): PerformanceEntry => ({
  name: url,
  entryType: "navigation",
  startTime: 0,
  duration: 0,
  toJSON: () => ({}),
});

type UseHeadingFocus = () => RefObject<HTMLHeadingElement | null>;

const loadHook = async (): Promise<{ useHeadingFocus: UseHeadingFocus }> => {
  vi.resetModules();
  return import("@/components/useHeadingFocus");
};

const Page = ({ useHook }: { useHook: UseHeadingFocus }): ReactElement => {
  const ref = useHook();
  return (
    <>
      <a href="#main">Skip to content</a>
      <h1 ref={ref} tabIndex={-1}>
        Page heading
      </h1>
    </>
  );
};

afterEach(() => {
  window.history.pushState({}, "", "/");
});

describe("useHeadingFocus", () => {
  it("leaves focus alone on the page the browser loaded directly", async () => {
    window.history.pushState({}, "", "/plan");
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([entry("http://localhost/plan")]);
    const { useHeadingFocus } = await loadHook();

    render(<Page useHook={useHeadingFocus} />);

    expect(screen.getByRole("heading", { name: "Page heading" })).not.toHaveFocus();
  });

  it("focuses the heading after a client-side route change", async () => {
    window.history.pushState({}, "", "/plan/summary");
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([entry("http://localhost/plan")]);
    const { useHeadingFocus } = await loadHook();

    render(<Page useHook={useHeadingFocus} />);

    expect(screen.getByRole("heading", { name: "Page heading" })).toHaveFocus();
  });

  it("focuses the heading when the browser reports no navigation entry", async () => {
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([]);
    const { useHeadingFocus } = await loadHook();

    render(<Page useHook={useHeadingFocus} />);

    expect(screen.getByRole("heading", { name: "Page heading" })).toHaveFocus();
  });

  it("keeps focusing once the visitor has navigated inside the app", async () => {
    vi.spyOn(performance, "getEntriesByType").mockReturnValue([entry("http://localhost/plan")]);
    const { useHeadingFocus } = await loadHook();
    window.history.pushState({}, "", "/plan/summary");
    const first = render(<Page useHook={useHeadingFocus} />);
    first.unmount();

    window.history.pushState({}, "", "/plan");
    render(<Page useHook={useHeadingFocus} />);

    expect(screen.getByRole("heading", { name: "Page heading" })).toHaveFocus();
  });
});
