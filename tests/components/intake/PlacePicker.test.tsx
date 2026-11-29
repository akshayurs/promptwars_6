import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ReactElement } from "react";

import { PlacePicker } from "@/components/intake/PlacePicker";
import type { Place } from "@/lib/schema/air";

import { hangUntilAborted, jsonResponse, requestBody, stubFetch } from "../helpers";

const DELHI: Place = { label: "Delhi, India", latitude: 28.61, longitude: 77.21 };
const NEW_DELHI: Place = { label: "New Delhi, India", latitude: 28.63, longitude: 77.22 };

const Harness = ({ error }: { error?: string }): ReactElement => {
  const [place, setPlace] = useState<Place | null>(null);
  return <PlacePicker place={place} error={error} onChange={setPlace} />;
};

const searchBox = (): HTMLElement => screen.getByRole("textbox", { name: "Town or city" });
const searchButton = (): HTMLElement => screen.getByRole("button", { name: "Search" });

const stubGeolocation = (getCurrentPosition: Geolocation["getCurrentPosition"]): void => {
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition },
  });
};

const position = (latitude: number, longitude: number): GeolocationPosition => ({
  coords: {
    latitude,
    longitude,
    accuracy: 5,
    altitude: null,
    altitudeAccuracy: null,
    heading: null,
    speed: null,
    toJSON: () => ({}),
  },
  timestamp: 0,
  toJSON: () => ({}),
});

afterEach(() => {
  Reflect.deleteProperty(navigator, "geolocation");
});

describe("PlacePicker search", () => {
  it("searches with the button and offers the matches as a radio group", async () => {
    const fetchStub = stubFetch(() => jsonResponse({ places: [DELHI, NEW_DELHI] }));
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(searchBox(), "Delhi");
    await user.click(searchButton());

    expect(fetchStub).toHaveBeenCalledWith(
      "/api/places",
      expect.objectContaining({ method: "POST" }),
    );
    expect(requestBody(fetchStub)).toEqual({ query: "Delhi" });
    expect(await screen.findByRole("group", { name: "Choose your area" })).toBeVisible();
    expect(screen.getAllByRole("radio")).toHaveLength(2);
    expect(screen.getByText("2 places found. Choose yours below.")).toBeVisible();
  });

  it("searches when Enter is pressed in the field", async () => {
    const fetchStub = stubFetch(() => jsonResponse({ places: [DELHI] }));
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(searchBox(), "Delhi{Enter}");

    expect(await screen.findByRole("radio", { name: "Delhi, India" })).toBeVisible();
    expect(fetchStub).toHaveBeenCalledTimes(1);
  });

  it("announces the chosen place as Selected", async () => {
    stubFetch(() => jsonResponse({ places: [DELHI, NEW_DELHI] }));
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(searchBox(), "Delhi{Enter}");
    await user.click(await screen.findByRole("radio", { name: "New Delhi, India" }));

    expect(screen.getByText(/Selected:/u)).toHaveTextContent("Selected: New Delhi, India");
    expect(screen.getByRole("radio", { name: "New Delhi, India" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Delhi, India" })).not.toBeChecked();
  });

  it("tells the user when nothing matches", async () => {
    stubFetch(() => jsonResponse({ places: [] }));
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(searchBox(), "Nowhereville{Enter}");

    expect(
      await screen.findByText("No places found. Check the spelling or try a nearby city."),
    ).toBeVisible();
    expect(screen.queryByRole("group", { name: "Choose your area" })).not.toBeInTheDocument();
  });

  it("shows the server's error message when the lookup fails", async () => {
    stubFetch(() => jsonResponse({ error: "Place search is unavailable right now." }, 502));
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(searchBox(), "Delhi{Enter}");

    expect(await screen.findByText("Place search is unavailable right now.")).toBeVisible();
  });

  it("prefers the query-specific validation message", async () => {
    stubFetch(() =>
      jsonResponse(
        { error: "Invalid request", issues: [{ path: "query", message: "Use letters only" }] },
        400,
      ),
    );
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(searchBox(), "De1hi{Enter}");

    expect(await screen.findByText("Use letters only")).toBeVisible();
  });

  it("reports a network failure", async () => {
    stubFetch(() => Promise.reject(new TypeError("offline")));
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(searchBox(), "Delhi{Enter}");

    expect(await screen.findByText("Network error. Check your connection.")).toBeVisible();
  });

  it("keeps Search available but explains, without searching, below two characters", async () => {
    const fetchStub = stubFetch(() => jsonResponse({ places: [] }));
    const user = userEvent.setup();
    render(<Harness />);

    expect(searchButton()).not.toHaveAttribute("aria-disabled");
    await user.type(searchBox(), " D ");
    await user.click(searchButton());
    await user.type(searchBox(), "{Enter}");

    expect(fetchStub).not.toHaveBeenCalled();
    expect(screen.getByText("Type at least 2 letters, then search.")).toBeVisible();
  });

  it("shows a busy state while searching", async () => {
    stubFetch((_url, init) => hangUntilAborted(init));
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(searchBox(), "Delhi{Enter}");

    const busyButton = await screen.findByRole("button", { name: "Searching…" });
    expect(busyButton).toHaveAttribute("aria-busy", "true");
    expect(screen.getByText("Searching…", { selector: "p" })).toBeVisible();
  });

  it("keeps the newer results when an older search answers late", async () => {
    const { promise: lateAnswer, resolve: answerLate } = Promise.withResolvers<Response>();
    let call = 0;
    stubFetch(() => {
      call += 1;
      return call === 1 ? lateAnswer : jsonResponse({ places: [NEW_DELHI] });
    });
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(searchBox(), "Delhi{Enter}");
    await user.type(searchBox(), "{Enter}");
    expect(await screen.findByRole("radio", { name: "New Delhi, India" })).toBeVisible();
    answerLate(jsonResponse({ places: [DELHI] }));
    await Promise.resolve();

    expect(await screen.findByText("1 place found. Choose it below.")).toBeVisible();
    expect(screen.queryByRole("radio", { name: "Delhi, India" })).not.toBeInTheDocument();
  });

  it("ignores a superseded search when a newer one is started", async () => {
    let call = 0;
    stubFetch((_url, init) => {
      call += 1;
      return call === 1 ? hangUntilAborted(init) : jsonResponse({ places: [NEW_DELHI] });
    });
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(searchBox(), "Delhi{Enter}");
    await user.type(searchBox(), "{Enter}");

    expect(await screen.findByRole("radio", { name: "New Delhi, India" })).toBeVisible();
    expect(screen.getByText("1 place found. Choose it below.")).toBeVisible();
    expect(screen.queryByText("The request was cancelled.")).not.toBeInTheDocument();
  });

  it("shows the field error passed by the form", () => {
    render(<Harness error="Choose your town or use your current location" />);

    expect(searchBox()).toHaveAccessibleDescription(
      /Choose your town or use your current location/u,
    );
    expect(searchBox()).toBeInvalid();
  });
});

describe("PlacePicker current location", () => {
  it("asks for a coarse, recent, time-limited position", async () => {
    const getPosition = vi.fn<Geolocation["getCurrentPosition"]>();
    stubGeolocation(getPosition);
    const user = userEvent.setup();
    render(<PlacePicker place={null} error={undefined} onChange={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Use my current location" }));

    expect(getPosition.mock.calls[0]?.[2]).toEqual({
      enableHighAccuracy: false,
      timeout: 10_000,
      maximumAge: 600_000,
    });
  });

  it("rounds the device coordinates to two decimals", async () => {
    stubGeolocation((success) => {
      success(position(28.61234, 77.20987));
    });
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<PlacePicker place={null} error={undefined} onChange={onChange} />);

    await user.click(screen.getByRole("button", { name: "Use my current location" }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith({
      label: "Current location (28.61, 77.21)",
      latitude: 28.61,
      longitude: 77.21,
    });
    expect(screen.getByText("Using your current location.")).toBeVisible();
  });

  it("replaces earlier search results once the location is used", async () => {
    stubFetch(() => jsonResponse({ places: [DELHI] }));
    stubGeolocation((success) => {
      success(position(28.6, 77.2));
    });
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(searchBox(), "Delhi{Enter}");
    await screen.findByRole("radio", { name: "Delhi, India" });
    await user.click(screen.getByRole("button", { name: "Use my current location" }));

    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(screen.getByText(/Selected:/u)).toHaveTextContent("Current location (28.60, 77.20)");
  });

  it.each([
    [1, "Location permission was denied. Search for your town instead."],
    [2, "Your location is unavailable right now. Search for your town instead."],
    [3, "Finding your location took too long. Search for your town instead."],
    [0, "Your location is unavailable."],
  ])("explains geolocation error code %i", async (code, message) => {
    stubGeolocation((_success, failure) => {
      failure?.({
        code,
        message: "",
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      });
    });
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(screen.getByRole("button", { name: "Use my current location" }));

    expect(screen.getByText(message)).toBeVisible();
  });

  it("says so when the browser has no geolocation API", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(screen.getByRole("button", { name: "Use my current location" }));

    expect(
      screen.getByText("This browser cannot share your location. Search for your town instead."),
    ).toBeVisible();
  });

  it("shows progress while waiting for the device", async () => {
    stubGeolocation(() => undefined);
    const user = userEvent.setup();
    render(<Harness />);

    await user.click(screen.getByRole("button", { name: "Use my current location" }));

    expect(screen.getByText("Finding your location…")).toBeVisible();
  });
});
