import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import userEvent from "@testing-library/user-event";

import AccessibilityPage, { metadata as accessibilityMetadata } from "@/app/accessibility/page";
import ErrorPage from "@/app/error";
import MethodologyPage, { metadata as methodologyMetadata } from "@/app/methodology/page";
import NotFound, { metadata as notFoundMetadata } from "@/app/not-found";
import HomePage from "@/app/page";
import RootLoading from "@/app/loading";
import PlanLoading from "@/app/plan/loading";
import PlanPage, { metadata as planMetadata } from "@/app/plan/page";
import SummaryLoading from "@/app/plan/summary/loading";
import SummaryPage, { metadata as summaryMetadata } from "@/app/plan/summary/page";
import { AQI_CATEGORIES } from "@/lib/aqi";
import { EMISSION_FACTORS } from "@/lib/emissionFactors";

import { makeIntake, makeWorkspace } from "../fixtures";
import { resetWorkspace, seedWorkspace } from "../helpers";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/",
}));

afterEach(resetWorkspace);

describe("home page", () => {
  it("introduces the product and shows the intake form", () => {
    render(<HomePage />);

    expect(
      screen.getByRole("heading", { level: 1, name: /Breathe cleaner air today/u }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Get my clean-air plan" })).toBeVisible();
    expect(screen.queryByText(/saved plan/u)).not.toBeInTheDocument();
  });

  it("holds the form's space until the browser store has loaded, so nothing shifts", () => {
    const html = renderToStaticMarkup(<HomePage />);

    expect(html).toContain("Loading the form…");
    expect(html).not.toContain("Get my clean-air plan");
  });

  it("points returning visitors at their saved plan", () => {
    seedWorkspace(makeWorkspace({ intake: makeIntake() }));
    render(<HomePage />);

    expect(screen.getByRole("link", { name: "Open your plan" })).toHaveAttribute("href", "/plan");
  });
});

describe("loading states", () => {
  it("hold the plan and summary space while the routes load", () => {
    render(
      <>
        <RootLoading />
        <PlanLoading />
        <SummaryLoading />
      </>,
    );

    expect(screen.getByText("Loading your plan…")).toBeInTheDocument();
    expect(screen.getByText("Loading your summary…")).toBeInTheDocument();
    expect(screen.getByText("Loading the page…")).toBeInTheDocument();
  });
});

describe("methodology page", () => {
  it("explains every calculation with the same figures the app uses", () => {
    render(<MethodologyPage />);

    expect(screen.getByRole("heading", { level: 1, name: "How we calculate" })).toBeVisible();
    for (const name of [
      "Air Quality Index bands",
      "WHO guideline multiples",
      "Stagnant air",
      "Exposure comparisons",
      "Travel swaps and the impact tally",
      "Purifier size",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeVisible();
    }
    expect(screen.getByRole("rowheader", { name: "0–50" })).toBeVisible();
    expect(screen.getByRole("rowheader", { name: "301 and above" })).toBeVisible();
    expect(screen.getAllByRole("row")).toHaveLength(
      // Header row plus one row per AQI band, WHO pollutant, outdoor slot and travel mode.
      AQI_CATEGORIES.length + 1 + 6 + 5 + Object.keys(EMISSION_FACTORS).length + 1,
    );
    expect(screen.getByRole("cell", { name: "0.164" })).toBeVisible();
    expect(screen.getByRole("rowheader", { name: "early-morning" })).toBeVisible();
    expect(screen.getByText(/Dividing by 1\.699 gives cubic feet per minute/u)).toBeVisible();
    expect(methodologyMetadata.title).toBe("How we calculate");
  });
});

describe("accessibility page", () => {
  it("states the target, known limits and how to report a problem", () => {
    render(<AccessibilityPage />);

    expect(screen.getByRole("heading", { level: 1, name: "Accessibility" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Known limitations" })).toBeVisible();
    expect(
      screen.getByRole("link", { name: "report it on the project's issue tracker" }),
    ).toHaveAttribute("href", "https://github.com/akshayurs/promptwars_6/issues");
    expect(accessibilityMetadata.title).toBe("Accessibility");
  });
});

describe("plan pages", () => {
  it("render the workspace and set their titles", () => {
    render(<PlanPage />);

    expect(screen.getByRole("heading", { level: 1, name: "No plan yet" })).toBeVisible();
    expect(planMetadata.title).toBe("Today's plan");
  });

  it("render the printable summary and set its title", () => {
    render(<SummaryPage />);

    expect(screen.getByRole("heading", { level: 1, name: "Clean-air plan summary" })).toBeVisible();
    expect(summaryMetadata.title).toBe("Printable summary");
  });
});

describe("not-found page", () => {
  it("says the page does not exist and links back to the intake form", () => {
    render(<NotFound />);

    expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    expect(screen.getByRole("link", { name: /Back to the intake form/u })).toHaveAttribute(
      "href",
      "/",
    );
    expect(notFoundMetadata.title).toBe("Page not found");
  });
});

describe("error page", () => {
  it("reassures the user, shows the digest reference and retries on request", async () => {
    const retry = vi.fn();
    const user = userEvent.setup();
    render(
      <ErrorPage error={Object.assign(new Error("boom"), { digest: "d1g3st" })} retry={retry} />,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Something went wrong" })).toBeVisible();
    expect(screen.getByRole("alert")).toHaveTextContent("Your saved plan is unaffected.");
    expect(screen.getByText("d1g3st")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("omits the reference when the error has no digest", () => {
    render(<ErrorPage error={new Error("boom")} retry={vi.fn()} />);

    expect(screen.queryByText(/Reference id/u)).not.toBeInTheDocument();
  });
});
