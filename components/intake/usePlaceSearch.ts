"use client";

import { useRef, useState } from "react";

import { requestPlaces } from "@/lib/client";
import { roundCoordinate } from "@/lib/geo";
import type { Place } from "@/lib/schema/air";

export type PlaceSearch = {
  matches: Place[] | null;
  busy: boolean;
  message: string;
  search: (query: string) => Promise<void>;
  locate: (onFound: (place: Place) => void) => void;
};

const GEOLOCATION_ERRORS: Record<number, string> = {
  1: "Location permission was denied. Search for your town instead.",
  2: "Your location is unavailable right now. Search for your town instead.",
  3: "Finding your location took too long. Search for your town instead.",
};

/** Place lookup by name (server geocoding) or by the browser's location, rounded to ~1 km. */
export const usePlaceSearch = (): PlaceSearch => {
  const controllerRef = useRef<AbortController | null>(null);
  const [matches, setMatches] = useState<Place[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const search = async (query: string): Promise<void> => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setMessage("Searching…");
    const result = await requestPlaces(query, controller.signal);
    if (controller.signal.aborted) {
      return;
    }
    setBusy(false);
    if (!result.ok) {
      setMatches(null);
      setMessage(result.issues.query ?? result.message);
      return;
    }
    setMatches(result.value);
    setMessage(
      result.value.length === 0
        ? "No places found. Check the spelling or try a nearby city."
        : `${String(result.value.length)} places found. Choose yours below.`,
    );
  };

  const locate = (onFound: (place: Place) => void): void => {
    if (!("geolocation" in navigator)) {
      setMessage("This browser cannot share your location. Search for your town instead.");
      return;
    }
    setMessage("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const latitude = roundCoordinate(coords.latitude);
        const longitude = roundCoordinate(coords.longitude);
        setMatches(null);
        setMessage("Using your current location.");
        onFound({
          label: `Current location (${latitude.toFixed(2)}, ${longitude.toFixed(2)})`,
          latitude,
          longitude,
        });
      },
      (error) => {
        setMessage(GEOLOCATION_ERRORS[error.code] ?? "Your location is unavailable.");
      },
    );
  };

  return { matches, busy, message, search, locate };
};
