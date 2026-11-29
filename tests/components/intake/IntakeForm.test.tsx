import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { IntakeForm } from "@/components/intake/IntakeForm";
import { PlanRequestSchema } from "@/lib/schema/api";
import { workspaceStore } from "@/lib/workspaceStore";

import { makePlanResponse } from "../fixtures";
import { hangUntilAborted, jsonResponse, requestBody, resetWorkspace, stubFetch } from "../helpers";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/",
}));

type User = ReturnType<typeof userEvent.setup>;

const DELHI = { label: "Delhi, India", latitude: 28.61, longitude: 77.21 };

const submitButton = (): HTMLElement =>
  screen.getByRole("button", { name: "Get my clean-air plan" });
const summary = (): HTMLElement => screen.getByRole("alert");

const setNumber = async (user: User, label: string, value: string): Promise<void> => {
  const field = screen.getByRole("spinbutton", { name: label });
  await user.clear(field);
  await user.type(field, value);
};

const choosePlace = async (user: User): Promise<void> => {
  await user.type(screen.getByRole("textbox", { name: "Town or city" }), "Delhi{Enter}");
  await user.click(await screen.findByRole("radio", { name: DELHI.label }));
};

beforeEach(() => {
  push.mockClear();
});

afterEach(resetWorkspace);

describe("IntakeForm validation", () => {
  it("shows a focused error summary with a link to the place field when no place is chosen", async () => {
    const fetchStub = stubFetch(() => jsonResponse({}));
    const user = userEvent.setup();
    render(<IntakeForm />);

    await user.click(submitButton());

    expect(summary()).toHaveFocus();
    const link = screen.getByRole("link", {
      name: "Choose your town or use your current location",
    });
    expect(link).toHaveAttribute("href", "#intake-place");
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it("links household errors to the adults field", async () => {
    stubFetch((url) => jsonResponse(url === "/api/places" ? { places: [DELHI] } : {}));
    const user = userEvent.setup();
    render(<IntakeForm />);

    await choosePlace(user);
    await setNumber(user, "Adults", "0");
    await user.click(submitButton());

    expect(summary()).toHaveFocus();
    expect(
      screen.getByRole("link", { name: "Add at least one person to your household" }),
    ).toHaveAttribute("href", "#intake-household-adults");
    expect(screen.getByRole("spinbutton", { name: "Adults" })).toBeInvalid();
  });

  it("rejects a non-numeric count shown as an empty field", async () => {
    stubFetch((url) => jsonResponse(url === "/api/places" ? { places: [DELHI] } : {}));
    const user = userEvent.setup();
    render(<IntakeForm />);

    await choosePlace(user);
    await user.clear(screen.getByRole("spinbutton", { name: "Air purifiers you own" }));
    await user.click(submitButton());

    expect(screen.getByRole("link", { name: "Enter a number" })).toHaveAttribute(
      "href",
      "#intake-home-purifiers",
    );
  });

  it("reveals distance and days fields only once a commute mode is chosen, and requires them", async () => {
    stubFetch((url) => jsonResponse(url === "/api/places" ? { places: [DELHI] } : {}));
    const user = userEvent.setup();
    render(<IntakeForm />);

    expect(screen.queryByRole("spinbutton", { name: "One way (km)" })).not.toBeInTheDocument();
    expect(screen.queryByRole("spinbutton", { name: "Days a week" })).not.toBeInTheDocument();

    await choosePlace(user);
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Work or college commute" }),
      "Petrol car",
    );
    expect(screen.getByRole("spinbutton", { name: "One way (km)" })).toBeVisible();
    expect(screen.getByRole("spinbutton", { name: "Days a week" })).toBeVisible();

    await user.click(submitButton());

    expect(screen.getByRole("link", { name: "Enter the one-way distance" })).toHaveAttribute(
      "href",
      "#intake-travel-commuteKm",
    );
    expect(screen.getByRole("link", { name: "Enter how many days a week" })).toHaveAttribute(
      "href",
      "#intake-travel-commuteDays",
    );
  });

  it("hides the commute fields again when the mode returns to none", async () => {
    const user = userEvent.setup();
    render(<IntakeForm />);
    const select = screen.getByRole("combobox", { name: "Work or college commute" });

    await user.selectOptions(select, "Bus");
    await user.selectOptions(select, "No regular trip");

    expect(screen.queryByRole("spinbutton", { name: "One way (km)" })).not.toBeInTheDocument();
  });

  it("requires a school run distance once a school run mode is chosen", async () => {
    stubFetch((url) => jsonResponse(url === "/api/places" ? { places: [DELHI] } : {}));
    const user = userEvent.setup();
    render(<IntakeForm />);

    await choosePlace(user);
    await user.selectOptions(screen.getByRole("combobox", { name: "School run" }), "Walking");
    await user.click(submitButton());

    expect(screen.getByRole("link", { name: "Enter the one-way distance" })).toHaveAttribute(
      "href",
      "#intake-travel-schoolRunKm",
    );
  });
});

describe("IntakeForm submission", () => {
  it("posts the validated intake, starts the workspace and opens the plan", async () => {
    const response = makePlanResponse();
    const fetchStub = stubFetch((url) =>
      jsonResponse(url === "/api/places" ? { places: [DELHI] } : response),
    );
    const user = userEvent.setup();
    render(<IntakeForm />);

    await choosePlace(user);
    await setNumber(user, "Adults", "2");
    await setNumber(user, "Children under 12", "1");
    await user.click(screen.getByRole("checkbox", { name: "We have pets" }));
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Home type" }),
      "Independent house",
    );
    await setNumber(user, "Rooms (bedrooms and living rooms)", "4");
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Main heating in winter" }),
      "Gas heater",
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Main cooking fuel" }),
      "Induction or electric",
    );
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Work or college commute" }),
      "Bus",
    );
    await setNumber(user, "One way (km)", "7.5");
    await setNumber(user, "Days a week", "3");
    await user.selectOptions(screen.getByRole("combobox", { name: "School run" }), "Walking");
    await setNumber(user, "School run, one way (km)", "1");
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Usual outdoor exercise" }),
      "Evening (after 5)",
    );
    await user.type(
      screen.getByRole("textbox", { name: /Concerns or constraints/u }),
      "Near a building site",
    );
    await user.click(submitButton());

    expect(fetchStub).toHaveBeenLastCalledWith(
      "/api/plan",
      expect.objectContaining({ method: "POST" }),
    );
    const { intake } = PlanRequestSchema.parse(requestBody(fetchStub, 1));
    expect(intake).toEqual({
      place: DELHI,
      household: {
        adults: 2,
        children: 1,
        olderAdults: 0,
        pregnant: 0,
        respiratory: 0,
        pets: true,
      },
      home: { type: "house", rooms: 4, purifiers: 0, heating: "gas", cookingFuel: "electric" },
      travel: {
        commuteMode: "bus",
        commuteKm: 7.5,
        commuteDays: 3,
        schoolRunMode: "walk",
        schoolRunKm: 1,
        exerciseTime: "evening",
      },
      notes: "Near a building site",
    });
    expect(push).toHaveBeenCalledExactlyOnceWith("/plan");
    expect(workspaceStore.getSnapshot().workspace?.plan.headline).toBe(response.plan.headline);
    expect(workspaceStore.getSnapshot().workspace?.intake.place).toEqual(DELHI);
  });

  it("shows progress while the plan is written", async () => {
    stubFetch((url, init) =>
      url === "/api/places" ? jsonResponse({ places: [DELHI] }) : hangUntilAborted(init),
    );
    const user = userEvent.setup();
    render(<IntakeForm />);

    await choosePlace(user);
    await user.click(submitButton());

    expect(await screen.findByRole("button", { name: "Writing your plan…" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    expect(screen.getByText("Reading live air data and writing your plan…")).toBeVisible();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeVisible();
  });

  it("maps server issues on intake paths to their fields", async () => {
    stubFetch((url) =>
      url === "/api/places"
        ? jsonResponse({ places: [DELHI] })
        : jsonResponse(
            {
              error: "Some fields need attention.",
              issues: [
                { path: "intake.household.adults", message: "Server says too many adults" },
                { path: "intake.notes", message: "Server dislikes the notes" },
              ],
            },
            400,
          ),
    );
    const user = userEvent.setup();
    render(<IntakeForm />);

    await choosePlace(user);
    await user.click(submitButton());

    expect(
      await screen.findByRole("heading", { name: "Some fields need attention." }),
    ).toBeVisible();
    expect(summary()).toHaveFocus();
    expect(screen.getByRole("link", { name: "Server says too many adults" })).toHaveAttribute(
      "href",
      "#intake-household-adults",
    );
    expect(screen.getByRole("spinbutton", { name: "Adults" })).toHaveAccessibleDescription(
      "Server says too many adults",
    );
    expect(screen.getByRole("textbox", { name: /Concerns or constraints/u })).toBeInvalid();
    expect(push).not.toHaveBeenCalled();
    expect(workspaceStore.getSnapshot().workspace).toBeNull();
  });

  it("shows a server error without field issues as the summary heading", async () => {
    stubFetch((url) =>
      url === "/api/places"
        ? jsonResponse({ places: [DELHI] })
        : jsonResponse({ error: "The plan service is busy. Try again shortly." }, 503),
    );
    const user = userEvent.setup();
    render(<IntakeForm />);

    await choosePlace(user);
    await user.click(submitButton());

    expect(
      await screen.findByRole("heading", { name: "The plan service is busy. Try again shortly." }),
    ).toBeVisible();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("reports a network failure and keeps the form for another attempt", async () => {
    stubFetch((url) =>
      url === "/api/places"
        ? jsonResponse({ places: [DELHI] })
        : Promise.reject(new TypeError("Failed to fetch")),
    );
    const user = userEvent.setup();
    render(<IntakeForm />);

    await choosePlace(user);
    await user.click(submitButton());

    expect(
      await screen.findByRole("heading", { name: "Network error. Check your connection." }),
    ).toBeVisible();
    expect(summary()).toHaveFocus();
    expect(submitButton()).not.toHaveAttribute("aria-busy");
    expect(push).not.toHaveBeenCalled();
  });

  it("clears an earlier error summary when the next attempt is valid", async () => {
    stubFetch((url) =>
      url === "/api/places" ? jsonResponse({ places: [DELHI] }) : jsonResponse(makePlanResponse()),
    );
    const user = userEvent.setup();
    render(<IntakeForm />);

    await user.click(submitButton());
    expect(summary()).toBeVisible();
    await choosePlace(user);
    await user.click(submitButton());

    await vi.waitFor(() => {
      expect(push).toHaveBeenCalledWith("/plan");
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("cancels the request and announces the cancellation", async () => {
    stubFetch((url, init) =>
      url === "/api/places" ? jsonResponse({ places: [DELHI] }) : hangUntilAborted(init),
    );
    const user = userEvent.setup();
    render(<IntakeForm />);

    await choosePlace(user);
    await user.click(submitButton());
    await user.click(await screen.findByRole("button", { name: "Cancel" }));

    expect(screen.getByText("Plan request cancelled.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
    expect(submitButton()).toBeVisible();
    expect(push).not.toHaveBeenCalled();
    expect(workspaceStore.getSnapshot().workspace).toBeNull();
  });
});
