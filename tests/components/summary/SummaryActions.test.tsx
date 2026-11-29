import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { SummaryActions } from "@/components/summary/SummaryActions";
import { exportJson } from "@/lib/export";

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
});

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
      { href: "blob:clearair-test", name: "clearair-delhi-india-2029-06-01.json" },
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
});
