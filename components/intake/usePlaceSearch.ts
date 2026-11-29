"use client";

import { useState } from "react";

import { usePendingRequest } from "@/components/usePendingRequest";
import { requestPlaces } from "@/lib/client";
import { LIMITS } from "@/lib/constants";
import { roundCoordinate } from "@/lib/geo";
import type { Place } from "@/lib/schema/air";

export type PlaceSearch = {
  matches: Place[] | null;
  busy: boolean;
  message: string;
  search: (query: string) => Promise<void>;
  locate: (onFound: (place: Place) => void) => void;
};

const SEARCH_TEXTS = {
  pending: "Searching…",
  longWait: "Still searching. The place service is slow right now…",
  cancelled: "Search cancelled.",
};

// UI-only tunables: the plan uses the location rounded to about 1 km, so a coarse, recent fix is
// enough, and the browser must give up rather than wait forever.
const GEOLOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: false,
  timeout: 10_000,
  maximumAge: 600_000,
};

const geolocationMessage = (error: GeolocationPositionError): string => {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return "Location permission was denied. Search for your town instead.";
    case error.POSITION_UNAVAILABLE:
      return "Your location is unavailable right now. Search for your town instead.";
    case error.TIMEOUT:
      return "Finding your location took too long. Search for your town instead.";
    default:
      return "Your location is unavailable.";
  }
};

const foundMessage = (count: number): string => {
  if (count === 0) {
    return "No places found. Check the spelling or try a nearby city.";
  }
  return count === 1
    ? "1 place found. Choose it below."
    : `${String(count)} places found. Choose yours below.`;
};

const currentLocation = ({ latitude, longitude }: GeolocationCoordinates): Place => {
  const lat = roundCoordinate(latitude);
  const lon = roundCoordinate(longitude);
  const digits = LIMITS.coordinateDecimals;
  return {
    label: `Current location (${lat.toFixed(digits)}, ${lon.toFixed(digits)})`,
    latitude: lat,
    longitude: lon,
  };
};

/** Place lookup by name (server geocoding) or by the browser's location, rounded to ~1 km. */
export const usePlaceSearch = (): PlaceSearch => {
  const pending = usePendingRequest(SEARCH_TEXTS);
  const [matches, setMatches] = useState<Place[] | null>(null);
  const [message, setMessage] = useState("");

  const search = async (query: string): Promise<void> => {
    if (query.length < LIMITS.minQueryChars) {
      setMessage(`Type at least ${String(LIMITS.minQueryChars)} letters, then search.`);
      return;
    }
    setMessage("");
    const signal = pending.begin();
    const result = await requestPlaces(query, signal);
    if (!pending.settle(signal)) {
      return;
    }
    if (!result.ok) {
      setMatches(null);
      setMessage(result.issues.query ?? result.message);
      return;
    }
    setMatches(result.value);
    setMessage(foundMessage(result.value.length));
  };

  const locate = (onFound: (place: Place) => void): void => {
    if (!("geolocation" in navigator)) {
      setMessage("This browser cannot share your location. Search for your town instead.");
      return;
    }
    setMessage("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setMatches(null);
        setMessage("Using your current location.");
        onFound(currentLocation(coords));
      },
      (error) => {
        setMessage(geolocationMessage(error));
      },
      GEOLOCATION_OPTIONS,
    );
  };

  return {
    matches,
    busy: pending.busy,
    message: pending.statusText || message,
    search,
    locate,
  };
};
