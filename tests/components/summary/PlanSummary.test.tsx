import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";

import { PlanSummary } from "@/components/summary/PlanSummary";

import { IDS, makeBareSwap, makePlan, makeTransportSwap, makeWorkspace } from "../fixtures";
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

    expect(screen.getByText(makeWorkspace().intake.place.label)).toBeVisible();
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
    const air = block("Air today");
    expect(within(air).getByText(/US AQI 228/u)).toBeVisible();
    expect(within(air).getByText("Very unhealthy")).toBeVisible();
    expect(within(air).getByText(/PM2\.5 87\.3 µg\/m³\./u)).toBeVisible();
    expect(
      within(air).getByText(/Best time outdoors 13:00–15:00 tomorrow; stay in 19:00–21:00\./u),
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
    expect(items[0]).toHaveTextContent(
      "20:00 Seal the bedroom: Close windows and run the purifier.",
    );
    expect(items[1]).toHaveTextContent(
      "07:00 (tomorrow) Indoor yoga: Move morning exercise indoors.",
    );
  });

  it("says no commitments were chosen yet", () => {
    seedWorkspace();
    render(<PlanSummary />);

    expect(within(block("Our commitments")).getByText("No commitments chosen yet.")).toBeVisible();
    expect(screen.queryByText(/kg CO₂e a year/u)).not.toBeInTheDocument();
  });

  it("lists committed fixes and swaps with the same split tally as the plan page", () => {
    seedWorkspace(
      makeWorkspace({ commitments: [IDS.hackBoxFan, IDS.swapTransport, IDS.swapHeating] }),
    );
    render(<PlanSummary />);

    const commitments = block("Our commitments");
    expect(within(commitments).getByText("Box-fan filter")).toBeVisible();
    expect(
      within(commitments).getByText("Metro three days a week (9.7 kg CO₂e/week, calculated)"),
    ).toBeVisible();
    expect(
      within(commitments).getByText("Electric oil heater (9 kg CO₂e/week, AI estimate)"),
    ).toBeVisible();
    expect(within(commitments).getByText("504 kg CO₂e a year avoided")).toBeVisible();
    expect(
      within(commitments).getByText(
        "Plus about 468 kg a year avoided by home changes, estimated by AI.",
      ),
    ).toBeVisible();
  });

  it("lists a committed swap without an estimate", () => {
    const bare = makeBareSwap();
    const plan = { ...makePlan(), swaps: [makeTransportSwap(), bare] };
    seedWorkspace(makeWorkspace({ plan, commitments: [bare.id] }));
    render(<PlanSummary />);

    const commitments = block("Our commitments");
    expect(within(commitments).getByText("Electric oil heater")).toBeVisible();
    expect(within(commitments).getByText("0 kg CO₂e a year avoided")).toBeVisible();
  });

  it("lists the warning signs to watch for per group", () => {
    seedWorkspace();
    render(<PlanSummary />);

    const health = within(block("Health watch")).getAllByRole("listitem");
    expect(health[0]).toHaveTextContent("Children under 12: watch for Wheezing");
    expect(health[1]).toHaveTextContent(
      "People with asthma, COPD or heart conditions: watch for Breathlessness at rest",
    );
  });

  it("omits the health block when the plan has no health notes", () => {
    seedWorkspace(makeWorkspace({ plan: { ...makePlan(), health: [] } }));
    render(<PlanSummary />);

    expect(screen.queryByRole("heading", { name: "Health watch" })).not.toBeInTheDocument();
  });

  it("lists the community actions to share with neighbours", () => {
    seedWorkspace();
    render(<PlanSummary />);

    const community = within(block("With neighbours")).getAllByRole("listitem");
    expect(community[0]).toHaveTextContent("School AQI flags: Ask the school to fly AQI flags.");
    expect(community).toHaveLength(2);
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
