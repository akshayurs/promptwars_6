import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";

import { PlanSummary } from "@/components/summary/PlanSummary";

import { IDS, makeBareSwap, makePlan, makeWorkspace } from "../fixtures";
import { resetWorkspace, savedWorkspaceJson, seedWorkspace } from "../helpers";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/plan/summary",
}));

beforeEach(() => {
  push.mockClear();
});

afterEach(resetWorkspace);

const block = (title: string): HTMLElement =>
  screen.getByRole("heading", { level: 2, name: title }).closest("section")!;

describe("PlanSummary without a plan", () => {
  it("offers to create one and hides the actions", () => {
    render(<PlanSummary />);

    expect(screen.getByText("Summary")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Clean-air plan summary" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Create your clean-air plan" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(screen.queryByRole("button", { name: "Print" })).not.toBeInTheDocument();
  });

  it("renders a placeholder from the server snapshot", () => {
    const html = renderToStaticMarkup(<PlanSummary />);

    expect(html).toContain("Loading your summary…");
  });
});

describe("PlanSummary with a plan", () => {
  it("shows the place, today's air and the best and worst outdoor times", () => {
    seedWorkspace();
    render(<PlanSummary />);

    expect(screen.getByText("Delhi, India")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
    const air = block("Air today");
    expect(within(air).getByText(/US AQI 168/u)).toBeVisible();
    expect(within(air).getByText("Unhealthy")).toBeVisible();
    expect(within(air).getByText(/PM2\.5 112 µg\/m³\./u)).toBeVisible();
    expect(
      within(air).getByText(/Best time outdoors 13:00–15:00; stay in 19:00–21:00\./u),
    ).toBeVisible();
  });

  it("leaves out outdoor times without forecast data", () => {
    seedWorkspace(makeWorkspace({ air: { ...makeWorkspace().air, hourly: [] } }));
    render(<PlanSummary />);

    expect(screen.queryByText(/Best time outdoors/u)).not.toBeInTheDocument();
  });

  it("lists the next 24 hours of routine from the current local hour", () => {
    seedWorkspace();
    render(<PlanSummary />);

    const items = within(block("Next 24 hours")).getAllByRole("listitem");
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveTextContent("14:00 Afternoon walk: Walk the children around the park.");
    expect(items[2]).toHaveTextContent(
      "07:00 (tomorrow) Seal the windows: Keep windows shut and run the purifier.",
    );
  });

  it("says no commitments were chosen yet", () => {
    seedWorkspace();
    render(<PlanSummary />);

    expect(within(block("Our commitments")).getByText("No commitments chosen yet.")).toBeVisible();
    expect(screen.queryByText(/Together:/u)).not.toBeInTheDocument();
  });

  it("lists committed fixes and swaps with their impact and a yearly total", () => {
    seedWorkspace(
      makeWorkspace({
        commitments: [IDS.hackSeal, IDS.swapTransport, IDS.swapCooking],
      }),
    );
    render(<PlanSummary />);

    const commitments = block("Our commitments");
    expect(within(commitments).getByText("Seal door gaps")).toBeVisible();
    expect(
      within(commitments).getByText("Metro commute (8.1 kg CO₂e/week, calculated)"),
    ).toBeVisible();
    expect(
      within(commitments).getByText("Induction hob (2.5 kg CO₂e/week, estimated)"),
    ).toBeVisible();
    expect(
      within(commitments).getByText("Together: about 551 kg CO₂e a year avoided."),
    ).toBeVisible();
  });

  it("lists a committed swap without an estimate and no yearly total", () => {
    const bare = makeBareSwap();
    const plan = makePlan({ swaps: [makePlan().swaps[0]!, bare] });
    seedWorkspace(makeWorkspace({ plan, commitments: [bare.id] }));
    render(<PlanSummary />);

    const commitments = block("Our commitments");
    expect(within(commitments).getByText("Induction hob")).toBeVisible();
    expect(within(commitments).queryByText(/Together:/u)).not.toBeInTheDocument();
  });

  it("lists the warning signs to watch for per group", () => {
    seedWorkspace();
    render(<PlanSummary />);

    const health = within(block("Health watch")).getAllByRole("listitem");
    expect(health[0]).toHaveTextContent(
      "People with asthma, COPD or heart conditions: watch for Wheezing; Chest tightness",
    );
    expect(health[1]).toHaveTextContent("Children under 12: watch for Persistent cough");
  });

  it("omits the health block when the plan has no health notes", () => {
    seedWorkspace(makeWorkspace({ plan: makePlan({ health: [] }) }));
    render(<PlanSummary />);

    expect(screen.queryByRole("heading", { name: "Health watch" })).not.toBeInTheDocument();
  });

  it("clears the saved plan after two clicks and returns to the intake form", async () => {
    seedWorkspace();
    const user = userEvent.setup();
    render(<PlanSummary />);
    expect(savedWorkspaceJson()).not.toBeNull();

    await user.click(screen.getByRole("button", { name: "Clear saved plan" }));
    expect(savedWorkspaceJson()).not.toBeNull();
    await user.click(screen.getByRole("button", { name: "Confirm: delete saved plan" }));

    expect(savedWorkspaceJson()).toBeNull();
    expect(push).toHaveBeenCalledExactlyOnceWith("/");
    expect(await screen.findByRole("link", { name: "Create your clean-air plan" })).toBeVisible();
  });
});
