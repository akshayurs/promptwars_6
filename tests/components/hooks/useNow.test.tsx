import { act, render, screen } from "@testing-library/react";
import type { ReactElement } from "react";

import { useNow } from "@/components/useNow";

const Clock = (): ReactElement => <p>{new Date(useNow()).toISOString()}</p>;

describe("useNow", () => {
  it("re-reads the time every minute and stops when unmounted", () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "Date"] });
    vi.setSystemTime(new Date("2029-06-01T12:00:00.000Z"));
    const { unmount } = render(<Clock />);
    expect(screen.getByText("2029-06-01T12:00:00.000Z")).toBeVisible();

    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(screen.getByText("2029-06-01T12:01:00.000Z")).toBeVisible();
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
