import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";

import { RefinePanel } from "@/components/plan/RefinePanel";
import { useWorkspace } from "@/components/useWorkspace";
import { summarizeAir } from "@/lib/air/describe";
import { RefineRequestSchema } from "@/lib/schema/api";
import { workspaceStore } from "@/lib/workspaceStore";

import { IDS, makePlan, makePlanResponse, makeWorkspace } from "../fixtures";
import {
  hangUntilAborted,
  jsonResponse,
  requestBody,
  resetWorkspace,
  seedWorkspace,
  stubFetch,
} from "../helpers";

const REFINED_HEADLINE = "Refined: leave the car at home";
const refined = (reply?: string): ReturnType<typeof makePlanResponse> =>
  makePlanResponse({
    plan: { ...makePlan(), headline: REFINED_HEADLINE },
    ...(reply === undefined ? {} : { reply }),
  });

const Harness = (): ReactElement | null => {
  const { workspace, dispatch } = useWorkspace();
  return workspace === null ? null : (
    <RefinePanel
      intake={workspace.intake}
      plan={workspace.plan}
      canUndo={workspace.previous !== null}
      summary={summarizeAir(workspace.air)}
      dispatch={dispatch}
    />
  );
};

const box = (): HTMLElement => screen.getByRole("textbox", { name: /What changed/u });
const update = (): HTMLElement => screen.getByRole("button", { name: "Update plan" });
const currentHeadline = (): string | undefined =>
  workspaceStore.getSnapshot().workspace?.plan.headline;

beforeEach(() => {
  seedWorkspace();
});

afterEach(resetWorkspace);

describe("RefinePanel", () => {
  it.each(["hi", "   ", ""])(
    "asks for at least three characters when the instruction is %j",
    async (text) => {
      const fetchStub = stubFetch(() => jsonResponse(refined()));
      const user = userEvent.setup();
      render(<Harness />);

      if (text !== "") {
        await user.type(box(), text);
      }
      await user.click(update());

      expect(box()).toHaveAccessibleDescription(/Write at least 3 characters\./u);
      expect(box()).toBeInvalid();
      expect(box()).toHaveFocus();
      expect(fetchStub).not.toHaveBeenCalled();
    },
  );

  it("sends the intake, plan and instruction, applies the revised plan and clears the box", async () => {
    const fetchStub = stubFetch(() => jsonResponse(refined()));
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(box(), "No car on Tuesdays");
    await user.click(update());

    expect(await screen.findByText(/Plan updated\. Choices you made are kept/u)).toBeVisible();
    expect(fetchStub).toHaveBeenCalledWith(
      "/api/refine",
      expect.objectContaining({ method: "POST" }),
    );
    const body = RefineRequestSchema.parse(requestBody(fetchStub));
    expect(body.instruction).toBe("No car on Tuesdays");
    expect(body.plan).toEqual(makeWorkspace().plan);
    expect(currentHeadline()).toBe(REFINED_HEADLINE);
    expect(box()).toHaveValue("");
  });

  it("undoes the last update and hides the undo button", async () => {
    stubFetch(() => jsonResponse(refined()));
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.queryByRole("button", { name: "Undo last update" })).not.toBeInTheDocument();

    await user.type(box(), "No car on Tuesdays");
    await user.click(update());
    await user.click(await screen.findByRole("button", { name: "Undo last update" }));

    expect(currentHeadline()).toBe(makeWorkspace().plan.headline);
    expect(screen.getByText("Previous plan restored.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Undo last update" })).not.toBeInTheDocument();
    expect(update()).toHaveFocus();
  });

  it("carries commitments over to items that remain after a refinement", async () => {
    workspaceStore.dispatch({ type: "toggleCommitment", id: IDS.swapHeating });
    stubFetch(() => jsonResponse(refined()));
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(box(), "Keep the cooking swap");
    await user.click(update());
    await screen.findByText(/Plan updated/u);

    expect(workspaceStore.getSnapshot().workspace?.commitments).toEqual([IDS.swapHeating]);
  });

  it("shows the server's field message on the instruction and keeps the text", async () => {
    stubFetch(() =>
      jsonResponse(
        {
          error: "Some fields need attention.",
          issues: [{ path: "instruction", message: "That is too vague" }],
        },
        400,
      ),
    );
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(box(), "Do better");
    await user.click(update());

    expect(await screen.findByText("That is too vague")).toBeVisible();
    expect(box()).toHaveValue("Do better");
    expect(currentHeadline()).toBe(makeWorkspace().plan.headline);
  });

  it("shows the server's general error on the field", async () => {
    stubFetch(() => jsonResponse({ error: "The plan service is busy." }, 503));
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(box(), "Do better");
    await user.click(update());

    expect(await screen.findByText("The plan service is busy.")).toBeVisible();
    expect(box()).toHaveFocus();
  });

  it("shows the model's direct answer when the reply carries one", async () => {
    stubFetch(() => jsonResponse(refined("Wear an N95 mask and keep the walk short.")));
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(box(), "How do I protect myself?");
    await user.click(update());

    expect(await screen.findByText("Wear an N95 mask and keep the walk short.")).toBeVisible();
  });

  it("counts characters against the limit", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(box(), "Hello");

    expect(box()).toHaveAccessibleDescription("5 of 320 characters");
  });

  it("reports a network failure", async () => {
    stubFetch(() => Promise.reject(new TypeError("offline")));
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(box(), "Do better");
    await user.click(update());

    expect(await screen.findByText("Network error. Check your connection.")).toBeVisible();
  });

  it("offers suggestions that fit the household and sends one verbatim", async () => {
    const fetchStub = stubFetch(() => jsonResponse(refined()));
    const user = userEvent.setup();
    render(<Harness />);

    expect(
      screen.getByRole("button", { name: /I have to be outside between 19:00 and 21:00/u }),
    ).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "I can only leave the car at home two days a week." }),
    );

    await screen.findByText(/Plan updated/u);
    expect(RefineRequestSchema.parse(requestBody(fetchStub)).instruction).toBe(
      "I can only leave the car at home two days a week.",
    );
  });

  it("shows progress, blocks suggestions and hides undo while a request runs", async () => {
    workspaceStore.dispatch({
      type: "refine",
      response: refined(),
    });
    const fetchStub = stubFetch((_url, init) => hangUntilAborted(init));
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getByRole("button", { name: "Undo last update" })).toBeVisible();

    await user.type(box(), "No car on Tuesdays");
    await user.click(update());

    expect(await screen.findByRole("button", { name: "Updating…" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    expect(screen.getByText("Updating your plan with the latest air data…")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Undo last update" })).not.toBeInTheDocument();
    const suggestion = screen.getByRole("button", {
      name: "I can only leave the car at home two days a week.",
    });
    expect(suggestion).toHaveAttribute("aria-disabled", "true");
    await user.click(suggestion);
    expect(fetchStub).toHaveBeenCalledTimes(1);
  });

  it("cancels an update and leaves the plan unchanged", async () => {
    stubFetch((_url, init) => hangUntilAborted(init));
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(box(), "No car on Tuesdays");
    await user.click(update());
    await user.click(await screen.findByRole("button", { name: "Cancel" }));

    expect(screen.getByText("Update cancelled. Your plan is unchanged.")).toBeVisible();
    expect(update()).toHaveFocus();
    expect(currentHeadline()).toBe(makeWorkspace().plan.headline);
    expect(box()).toHaveValue("No car on Tuesdays");
  });
});
