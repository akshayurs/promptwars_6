import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import ErrorPage from "@/app/error";
import NotFound, { metadata as notFoundMetadata } from "@/app/not-found";
import HomePage from "@/app/page";
import PlanPage, { metadata as planMetadata } from "@/app/plan/page";
import SummaryPage, { metadata as summaryMetadata } from "@/app/plan/summary/page";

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
    expect(screen.queryByText(/You have a saved plan/u)).not.toBeInTheDocument();
  });

  it("points returning visitors at their saved plan", () => {
    seedWorkspace(makeWorkspace({ intake: makeIntake() }));
    render(<HomePage />);

    expect(screen.getByRole("link", { name: "Open your plan" })).toHaveAttribute("href", "/plan");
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
