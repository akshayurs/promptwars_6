import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { SummaryActions } from "@/components/summary/SummaryActions";
import { exportJson, summaryText } from "@/lib/export";

import { makeWorkspace } from "../fixtures";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/plan/summary",
}));

const stubObjectUrls = (): {
  create: ReturnType<typeof vi.fn<(blob: Blob) => string>>;
  revoke: ReturnType<typeof vi.fn<(url: string) => void>>;
} => {
  const create = vi.fn<(blob: Blob) => string>(() => "blob:clearair-test");
  const revoke = vi.fn<(url: string) => void>();
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    writable: true,
    value: create,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    writable: true,
    value: revoke,
  });
  return { create, revoke };
};

beforeEach(() => {
  push.mockClear();
});

afterEach(() => {
  Reflect.deleteProperty(URL, "createObjectURL");
  Reflect.deleteProperty(URL, "revokeObjectURL");
  Reflect.deleteProperty(navigator, "share");
});

const stubShare = (share: (data: ShareData) => Promise<void>): ReturnType<typeof vi.fn> => {
  const stub = vi.fn(share);
  Object.defineProperty(navigator, "share", { configurable: true, writable: true, value: stub });
  return stub;
};

// user-event installs its own clipboard on setup, so clipboard spies go on after it.
const clickShare = async (prepare: () => void = () => undefined): Promise<void> => {
  const user = userEvent.setup();
  prepare();
  render(<SummaryActions workspace={makeWorkspace()} dispatch={vi.fn()} />);
  await user.click(screen.getByRole("button", { name: "Share" }));
};

describe("SummaryActions", () => {
  it("prints the page", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined);
    const user = userEvent.setup();
    render(<SummaryActions workspace={makeWorkspace()} dispatch={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Print" }));

    expect(print).toHaveBeenCalledTimes(1);
  });

  it("exports the workspace as a named JSON file and revokes the object URL", async () => {
    const { create, revoke } = stubObjectUrls();
    const downloads: Array<{ href: string; name: string }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click(
      this: HTMLAnchorElement,
    ) {
      downloads.push({ href: this.href, name: this.download });
    });
    const workspace = makeWorkspace();
    const user = userEvent.setup();
    render(<SummaryActions workspace={workspace} dispatch={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Export JSON" }));

    expect(create).toHaveBeenCalledTimes(1);
    const blob = create.mock.calls[0]?.[0];
    expect(blob?.type).toBe("application/json");
    expect(await blob?.text()).toBe(exportJson(workspace));
    expect(downloads).toEqual([
      {
        href: "blob:clearair-test",
        name: "clearair-delhi-national-capital-territory-of-delh-2029-06-01.json",
      },
    ]);
    expect(revoke).toHaveBeenCalledExactlyOnceWith("blob:clearair-test");
  });

  it("asks for a second click before clearing the saved plan", async () => {
    const dispatch = vi.fn();
    const user = userEvent.setup();
    render(<SummaryActions workspace={makeWorkspace()} dispatch={dispatch} />);

    await user.click(screen.getByRole("button", { name: "Clear saved plan" }));

    expect(dispatch).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Confirm: delete saved plan" })).toBeVisible();
    expect(
      screen.getByText("Press again to delete the plan from this browser. This cannot be undone."),
    ).toBeVisible();
  });

  it("clears the plan and goes home on the confirming click", async () => {
    const dispatch = vi.fn();
    const user = userEvent.setup();
    render(<SummaryActions workspace={makeWorkspace()} dispatch={dispatch} />);

    await user.click(screen.getByRole("button", { name: "Clear saved plan" }));
    await user.click(screen.getByRole("button", { name: "Confirm: delete saved plan" }));

    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "clear" });
    expect(push).toHaveBeenCalledExactlyOnceWith("/");
  });

  it("opens the share sheet with the plan as text", async () => {
    const share = stubShare(() => Promise.resolve());

    await clickShare();

    expect(share).toHaveBeenCalledExactlyOnceWith({
      title: "ClearAir plan",
      text: summaryText(makeWorkspace()),
    });
    expect(await screen.findByText("Plan shared.")).toBeVisible();
  });

  it("says nothing when the share sheet is dismissed", async () => {
    const share = stubShare(() => Promise.reject(new DOMException("Dismissed", "AbortError")));

    await clickShare();

    expect(share).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("copies the plan when the browser has no share sheet", async () => {
    const writeText = vi.fn<Clipboard["writeText"]>().mockResolvedValue();

    await clickShare(() => {
      vi.spyOn(navigator.clipboard, "writeText").mockImplementation(writeText);
    });

    expect(writeText).toHaveBeenCalledExactlyOnceWith(summaryText(makeWorkspace()));
    expect(await screen.findByText(/Plan copied\. Paste it into a message/u)).toBeVisible();
  });

  it("points to print and export when neither sharing nor copying works", async () => {
    await clickShare(() => {
      vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("Denied"));
    });

    expect(
      await screen.findByText("Sharing is not available here. Use Print or Export instead."),
    ).toBeVisible();
  });

  it("disarms the delete confirmation when focus leaves the button", async () => {
    const user = userEvent.setup();
    render(<SummaryActions workspace={makeWorkspace()} dispatch={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Clear saved plan" }));
    await user.tab();

    expect(screen.getByRole("button", { name: "Clear saved plan" })).toBeVisible();
  });

  it("disarms the delete confirmation on Escape, with no time limit", async () => {
    const dispatch = vi.fn();
    const user = userEvent.setup();
    render(<SummaryActions workspace={makeWorkspace()} dispatch={dispatch} />);

    await user.click(screen.getByRole("button", { name: "Clear saved plan" }));
    await user.keyboard("{Escape}");

    expect(screen.getByRole("button", { name: "Clear saved plan" })).toHaveFocus();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("stays armed on other keys", async () => {
    const user = userEvent.setup();
    render(<SummaryActions workspace={makeWorkspace()} dispatch={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Clear saved plan" }));
    await user.keyboard("{Shift}");

    expect(screen.getByRole("button", { name: "Confirm: delete saved plan" })).toBeVisible();
  });
});
