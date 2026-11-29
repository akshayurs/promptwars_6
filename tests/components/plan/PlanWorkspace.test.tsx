import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";

import { PlanWorkspace } from "@/components/plan/PlanWorkspace";

import { IDS, makeAir, makeWorkspace } from "../fixtures";
import {
  hangUntilAborted,
  jsonResponse,
  requestBody,
  resetWorkspace,
  savedWorkspaceJson,
  seedWorkspace,
  stubFetch,
} from "../helpers";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/plan",
}));

afterEach(resetWorkspace);

const tab = (name: string): HTMLElement => screen.getByRole("tab", { name });
const commitMetro = (): HTMLElement =>
  screen.getByRole("checkbox", { name: "I'll make this swap: Metro commute" });

describe("PlanWorkspace without a saved plan", () => {
  it("points back to the intake form", () => {
    render(<PlanWorkspace />);

    expect(screen.getByRole("heading", { level: 1, name: "No plan yet" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Create your clean-air plan" })).toHaveAttribute(
      "href",
      "/",
    );
  });

  it("renders a placeholder from the server snapshot before the browser store loads", () => {
    const html = renderToStaticMarkup(<PlanWorkspace />);

    expect(html).toContain("Loading your plan…");
    expect(html).not.toContain("No plan yet");
  });
});

describe("PlanWorkspace with a saved plan", () => {
  beforeEach(() => {
    seedWorkspace();
  });

  it("renders the headline, overview, air card, tally and refine panel", () => {
    render(<PlanWorkspace />);

    const { plan } = makeWorkspace();
    expect(screen.getByRole("heading", { level: 1, name: plan.headline })).toBeVisible();
    expect(screen.getByText(plan.overview)).toBeVisible();
    expect(screen.getByText("Clean-air plan · Delhi, India")).toBeVisible();
    expect(screen.getByRole("link", { name: "Printable summary" })).toHaveAttribute(
      "href",
      "/plan/summary",
    );
    expect(screen.getByRole("heading", { name: /US AQI 168/u })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Your impact" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Ask a what-if" })).toBeVisible();
  });

  it("moves focus to the page heading on an in-app visit", () => {
    render(<PlanWorkspace />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
  });

  it("shows the routine tab first and the other four sections on demand", async () => {
    const user = userEvent.setup();
    render(<PlanWorkspace />);

    expect(tab("Today's routine")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("heading", { name: /Seal the windows/u })).toBeVisible();

    await user.click(tab("Indoor air"));
    expect(await screen.findByRole("heading", { name: "Run a HEPA purifier" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Size a purifier for a bedroom" })).toBeVisible();

    await user.click(tab("Swaps and impact"));
    expect(screen.getByRole("heading", { name: /Metro commute/u })).toBeVisible();

    await user.click(tab("Health"));
    expect(screen.getByText(/General guidance, not medical advice/u)).toBeVisible();

    await user.click(tab("Community"));
    expect(screen.getByRole("heading", { name: "Start a car-pool" })).toBeVisible();
  });

  it("switches tabs with the arrow keys", async () => {
    const user = userEvent.setup();
    render(<PlanWorkspace />);

    tab("Today's routine").focus();
    await user.keyboard("{ArrowRight}");

    expect(tab("Indoor air")).toHaveAttribute("aria-selected", "true");
    expect(tab("Indoor air")).toHaveFocus();
    await user.keyboard("{ArrowLeft}");
    expect(tab("Today's routine")).toHaveAttribute("aria-selected", "true");
  });

  it("updates the tally live region and storage when a commitment is toggled", async () => {
    const user = userEvent.setup();
    render(<PlanWorkspace />);
    const tally = screen.getByRole("heading", { name: "Your impact" }).closest("section")!;
    expect(within(tally).getByText(/Tick the swaps/u)).toBeVisible();

    await user.click(tab("Swaps and impact"));
    await user.click(commitMetro());

    expect(within(tally).getByText("421 kg CO₂e a year avoided")).toBeVisible();
    expect(JSON.parse(savedWorkspaceJson() ?? "{}")).toMatchObject({
      commitments: [IDS.swapTransport],
    });

    await user.click(commitMetro());
    expect(within(tally).getByText(/Tick the swaps/u)).toBeVisible();
  });

  it("counts committed indoor fixes in the tally", async () => {
    const user = userEvent.setup();
    render(<PlanWorkspace />);

    await user.click(tab("Indoor air"));
    await user.click(screen.getByRole("checkbox", { name: "I'll do this: Seal door gaps" }));

    expect(screen.getByText(/1 indoor fix chosen/u)).toBeVisible();
  });

  it("warns when the browser refuses to save a change", async () => {
    const user = userEvent.setup();
    render(<PlanWorkspace />);
    expect(screen.queryByText(/did not let us save/u)).not.toBeInTheDocument();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });

    await user.click(tab("Swaps and impact"));
    await user.click(commitMetro());

    expect(screen.getByText(/This browser did not let us save your latest change/u)).toBeVisible();
    expect(screen.getByText("421 kg CO₂e a year avoided")).toBeVisible();
  });
});

describe("PlanWorkspace air refresh", () => {
  beforeEach(() => {
    seedWorkspace();
  });

  const refreshButton = (): HTMLElement => screen.getByRole("button", { name: "Refresh air data" });

  it("posts the saved place and shows the fresh air data", async () => {
    const fresh = makeAir({ current: { ...makeAir().current, usAqi: 42, pm25: 9 } });
    const fetchStub = stubFetch(() => jsonResponse(fresh));
    const user = userEvent.setup();
    render(<PlanWorkspace />);

    await user.click(refreshButton());

    expect(await screen.findByText("Air data updated.")).toBeVisible();
    expect(fetchStub).toHaveBeenCalledWith("/api/air", expect.objectContaining({ method: "POST" }));
    expect(requestBody(fetchStub)).toEqual({ place: makeWorkspace().intake.place });
    expect(screen.getByRole("heading", { name: /US AQI 42/u })).toHaveTextContent("Good");
  });

  it("shows the error and keeps the old air data when the refresh fails", async () => {
    stubFetch(() => jsonResponse({ error: "Air data is unavailable right now." }, 502));
    const user = userEvent.setup();
    render(<PlanWorkspace />);

    await user.click(refreshButton());

    expect(await screen.findByText("Air data is unavailable right now.")).toBeVisible();
    expect(screen.getByRole("heading", { name: /US AQI 168/u })).toBeVisible();
  });

  it("shows a busy button and progress text while refreshing", async () => {
    stubFetch((_url, init) => hangUntilAborted(init));
    const user = userEvent.setup();
    render(<PlanWorkspace />);

    await user.click(refreshButton());

    expect(await screen.findByRole("button", { name: "Refreshing…" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    expect(screen.getByText("Fetching the latest air data…")).toBeVisible();
  });

  it("clears a previous failure message when refreshing again", async () => {
    let call = 0;
    stubFetch(() => {
      call += 1;
      return call === 1
        ? jsonResponse({ error: "Air data is unavailable right now." }, 502)
        : jsonResponse(makeAir());
    });
    const user = userEvent.setup();
    render(<PlanWorkspace />);

    await user.click(refreshButton());
    await screen.findByText("Air data is unavailable right now.");
    await user.click(refreshButton());

    expect(await screen.findByText("Air data updated.")).toBeVisible();
    expect(screen.queryByText("Air data is unavailable right now.")).not.toBeInTheDocument();
  });
});
