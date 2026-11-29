import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { IntakeForm } from "@/components/intake/IntakeForm";
import { PlanRequestSchema } from "@/lib/schema/api";
import { workspaceStore } from "@/lib/workspaceStore";

import { makePlanResponse, makeWorkspace } from "../fixtures";
import {
  hangUntilAborted,
  jsonResponse,
  requestBody,
  resetWorkspace,
  seedWorkspace,
  stubFetch,
} from "../helpers";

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
  const field = screen.getByRole("textbox", { name: label });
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
      name: "Town or city: Choose your town or use your current location",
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
      screen.getByRole("link", { name: "Adults: Add at least one person to your household" }),
    ).toHaveAttribute("href", "#intake-household-adults");
    expect(screen.getByRole("textbox", { name: "Adults" })).toBeInvalid();
  });

  it("rejects a non-numeric count shown as an empty field", async () => {
    stubFetch((url) => jsonResponse(url === "/api/places" ? { places: [DELHI] } : {}));
    const user = userEvent.setup();
    render(<IntakeForm />);

    await choosePlace(user);
    await user.clear(screen.getByRole("textbox", { name: "Air purifiers you own" }));
    await user.click(submitButton());

    expect(
      screen.getByRole("link", { name: "Air purifiers you own: Enter a number" }),
    ).toHaveAttribute("href", "#intake-home-purifiers");
  });

  it("reveals distance and days fields only once a commute mode is chosen, and requires them", async () => {
    stubFetch((url) => jsonResponse(url === "/api/places" ? { places: [DELHI] } : {}));
    const user = userEvent.setup();
    render(<IntakeForm />);

    expect(
      screen.queryByRole("textbox", { name: "Commute, one way (km)" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Commute days a week" })).not.toBeInTheDocument();

    await choosePlace(user);
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Work or college commute" }),
      "Petrol car",
    );
    expect(screen.getByRole("textbox", { name: "Commute, one way (km)" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Commute days a week" })).toBeVisible();

    await user.click(submitButton());

    expect(
      screen.getByRole("link", {
        name: "Commute, one way (km): Enter your commute distance, one way",
      }),
    ).toHaveAttribute("href", "#intake-travel-commuteKm");
    expect(
      screen.getByRole("link", {
        name: "Commute days a week: Enter how many days a week you commute",
      }),
    ).toHaveAttribute("href", "#intake-travel-commuteDays");
  });

  it("hides the commute fields again when the mode returns to none", async () => {
    const user = userEvent.setup();
    render(<IntakeForm />);
    const select = screen.getByRole("combobox", { name: "Work or college commute" });

    await user.selectOptions(select, "Bus");
    await user.selectOptions(select, "No regular trip");

    expect(
      screen.queryByRole("textbox", { name: "Commute, one way (km)" }),
    ).not.toBeInTheDocument();
  });

  it("requires a school run distance once a school run mode is chosen", async () => {
    stubFetch((url) => jsonResponse(url === "/api/places" ? { places: [DELHI] } : {}));
    const user = userEvent.setup();
    render(<IntakeForm />);

    await choosePlace(user);
    await user.selectOptions(screen.getByRole("combobox", { name: "School run" }), "Walking");
    await user.click(submitButton());

    expect(
      screen.getByRole("link", {
        name: "School run, one way (km): Enter the school-run distance, one way",
      }),
    ).toHaveAttribute("href", "#intake-travel-schoolRunKm");
    expect(
      screen.getByRole("link", {
        name: "School days a week: Enter how many days a week you do the school run",
      }),
    ).toHaveAttribute("href", "#intake-travel-schoolRunDays");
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
    await setNumber(user, "Commute, one way (km)", "7.5");
    await setNumber(user, "Commute days a week", "3");
    await user.selectOptions(screen.getByRole("combobox", { name: "School run" }), "Walking");
    await setNumber(user, "School run, one way (km)", "1");
    await setNumber(user, "School days a week", "5");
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
        schoolRunDays: 5,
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

  it("ignores a second submit while the plan is being written", async () => {
    const fetchSpy = stubFetch((url, init) =>
      url === "/api/places" ? jsonResponse({ places: [DELHI] }) : hangUntilAborted(init),
    );
    const user = userEvent.setup();
    render(<IntakeForm />);

    await choosePlace(user);
    await user.click(submitButton());
    await screen.findByRole("button", { name: "Writing your plan…" });
    fireEvent.submit(screen.getByRole("button", { name: "Writing your plan…" }).closest("form")!);

    expect(fetchSpy.mock.calls.filter(([url]) => url === "/api/plan")).toHaveLength(1);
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
                { path: "elsewhere", message: "Server has a general concern" },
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
    expect(screen.getByText("Server has a general concern")).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Adults: Server says too many adults" }),
    ).toHaveAttribute("href", "#intake-household-adults");
    expect(screen.getByRole("textbox", { name: "Adults" })).toHaveAccessibleDescription(
      "Whole number, 0 to 20. Server says too many adults",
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

  it("explains a rate limit and lets the household try again", async () => {
    stubFetch((url) =>
      url === "/api/places"
        ? jsonResponse({ places: [DELHI] })
        : jsonResponse({ error: "Too many requests. Try again in a minute." }, 429),
    );
    const user = userEvent.setup();
    render(<IntakeForm />);

    await choosePlace(user);
    await user.click(submitButton());

    expect(
      await screen.findByRole("heading", { name: "Too many requests. Try again in a minute." }),
    ).toBeVisible();
    expect(submitButton()).not.toHaveAttribute("aria-busy");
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
    expect(submitButton()).toHaveFocus();
    expect(push).not.toHaveBeenCalled();
    expect(workspaceStore.getSnapshot().workspace).toBeNull();
  });

  it("sends one request when submit is pressed again while the plan is being written", async () => {
    const fetchStub = stubFetch((url, init) =>
      url === "/api/places" ? jsonResponse({ places: [DELHI] }) : hangUntilAborted(init),
    );
    const user = userEvent.setup();
    render(<IntakeForm />);

    await choosePlace(user);
    await user.click(submitButton());
    await user.click(await screen.findByRole("button", { name: "Writing your plan…" }));
    await user.type(screen.getByRole("textbox", { name: "Adults" }), "{Enter}");

    const planCalls = fetchStub.mock.calls.filter(([url]) => url === "/api/plan");
    expect(planCalls).toHaveLength(1);
  });
});

describe("IntakeForm layout and disclosure", () => {
  it("gives every section a heading for screen-reader navigation", () => {
    render(<IntakeForm />);

    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual([
      "1. Where you live",
      "2. Who lives with you",
      "3. Your home",
      "4. Trips and outdoor time",
      "5. Anything else",
    ]);
  });

  it("marks the place as required and says how long a search must be", () => {
    render(<IntakeForm />);

    const place = screen.getByRole("textbox", { name: "Town or city" });
    expect(place).toBeRequired();
    expect(place).toHaveAccessibleDescription(/Required\. Type at least 2 letters/u);
  });

  it("says the household details go to Gemini and counts note characters", async () => {
    const user = userEvent.setup();
    render(<IntakeForm />);

    expect(
      screen.getByText(/sends your household details and notes.*to Google Gemini/u),
    ).toBeVisible();
    const notes = screen.getByRole("textbox", { name: /Concerns or constraints/u });
    expect(notes).toHaveAccessibleDescription(/Leave out names and medical details/u);
    await user.type(notes, "Busy road");
    expect(notes).toHaveAccessibleDescription(/9 of 500 characters/u);
  });

  it("starts from the saved household so a new plan only needs what changed", () => {
    seedWorkspace(makeWorkspace());
    render(<IntakeForm />);

    expect(screen.getByText(/Selected:/u)).toHaveTextContent(makeWorkspace().intake.place.label);
    expect(screen.getByRole("textbox", { name: "Adults" })).toHaveValue("2");
    expect(screen.getByRole("combobox", { name: "Work or college commute" })).toHaveValue(
      "car-petrol",
    );
    expect(screen.getByRole("textbox", { name: "School days a week" })).toHaveValue("5");
    expect(screen.getByRole("textbox", { name: /Concerns or constraints/u })).toHaveValue(
      "My son has asthma.",
    );
  });
});
