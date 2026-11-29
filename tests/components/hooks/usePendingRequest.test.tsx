import { act, renderHook } from "@testing-library/react";

import { usePendingRequest, type PendingTexts } from "@/components/usePendingRequest";
import { LONG_WAIT_NOTICE_MS } from "@/lib/constants";

const TEXTS: PendingTexts = {
  pending: "Working on it",
  longWait: "Still working",
  cancelled: "Cancelled",
};

const setup = () => renderHook(() => usePendingRequest(TEXTS));

describe("usePendingRequest", () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  });

  it("is idle with no status text before a request starts", () => {
    const { result } = setup();

    expect(result.current.busy).toBe(false);
    expect(result.current.statusText).toBe("");
  });

  it("reports the pending text while a request runs", () => {
    const { result } = setup();

    act(() => {
      result.current.begin();
    });

    expect(result.current.busy).toBe(true);
    expect(result.current.statusText).toBe("Working on it");
  });

  it("switches to the long-wait text only after the notice delay", () => {
    const { result } = setup();
    act(() => {
      result.current.begin();
    });

    act(() => {
      vi.advanceTimersByTime(LONG_WAIT_NOTICE_MS - 1);
    });
    expect(result.current.statusText).toBe("Working on it");

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.statusText).toBe("Still working");
  });

  it("clears the status once the request settles and restarts the delay for the next one", () => {
    const { result } = setup();
    let signal = new AbortController().signal;
    act(() => {
      signal = result.current.begin();
      vi.advanceTimersByTime(LONG_WAIT_NOTICE_MS);
    });

    let settled = false;
    act(() => {
      settled = result.current.settle(signal);
    });
    expect(settled).toBe(true);
    expect(result.current.busy).toBe(false);
    expect(result.current.statusText).toBe("");

    act(() => {
      result.current.begin();
    });
    expect(result.current.statusText).toBe("Working on it");
  });

  it("never shows the long-wait text when the request settles in time", () => {
    const { result } = setup();
    let signal = new AbortController().signal;
    act(() => {
      signal = result.current.begin();
      vi.advanceTimersByTime(LONG_WAIT_NOTICE_MS - 1);
      result.current.settle(signal);
      vi.advanceTimersByTime(LONG_WAIT_NOTICE_MS * 2);
    });

    expect(result.current.statusText).toBe("");
  });

  it("aborts on cancel, announces it and tells the caller to ignore the result", () => {
    const { result } = setup();
    let signal = new AbortController().signal;
    act(() => {
      signal = result.current.begin();
    });

    act(() => {
      result.current.cancel();
    });

    expect(signal.aborted).toBe(true);
    expect(result.current.busy).toBe(false);
    expect(result.current.statusText).toBe("Cancelled");
    expect(result.current.settle(signal)).toBe(false);
  });

  it("aborts an earlier request when a newer one begins and clears the cancelled text", () => {
    const { result } = setup();
    let first = new AbortController().signal;
    act(() => {
      first = result.current.begin();
      result.current.cancel();
    });
    expect(result.current.statusText).toBe("Cancelled");

    let second = new AbortController().signal;
    let third = new AbortController().signal;
    act(() => {
      second = result.current.begin();
      third = result.current.begin();
    });

    expect(first.aborted).toBe(true);
    expect(second.aborted).toBe(true);
    expect(third.aborted).toBe(false);
    expect(result.current.statusText).toBe("Working on it");
  });

  it("aborts the in-flight request on unmount", () => {
    const { result, unmount } = setup();
    let signal = new AbortController().signal;
    act(() => {
      signal = result.current.begin();
    });

    unmount();

    expect(signal.aborted).toBe(true);
  });

  it("tolerates a cancel with no request in flight", () => {
    const { result } = setup();

    act(() => {
      result.current.cancel();
    });

    expect(result.current.statusText).toBe("Cancelled");
  });
});
