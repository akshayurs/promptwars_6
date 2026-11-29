"use client";

import { memo, useState, type KeyboardEvent, type ReactElement } from "react";

import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { MapPinIcon } from "@/components/ui/Icons";
import { LIMITS } from "@/lib/constants";
import type { Place } from "@/lib/schema/air";

import { FIELD_LABELS } from "./fieldLabels";
import { usePlaceSearch } from "./usePlaceSearch";

export type PlacePickerProps = {
  place: Place | null;
  error: string | undefined;
  onChange: (place: Place) => void;
};

const placeKey = (place: Place): string => `${String(place.latitude)},${String(place.longitude)}`;

type PlaceMatchesProps = {
  matches: readonly Place[];
  selected: Place | null;
  onChange: (place: Place) => void;
};

const PlaceMatches = ({ matches, selected, onChange }: PlaceMatchesProps): ReactElement => (
  <fieldset className="flex flex-col gap-2">
    <legend className="mb-1 text-sm font-medium text-ink">Choose your area</legend>
    {matches.map((match) => (
      <label
        key={placeKey(match)}
        className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-line px-3 py-2 hover:border-brand has-checked:border-brand has-checked:bg-brand-soft"
      >
        <input
          type="radio"
          name="intake-place-choice"
          className="size-5 accent-brand"
          checked={selected !== null && placeKey(selected) === placeKey(match)}
          onChange={() => {
            onChange(match);
          }}
        />
        <span className="text-sm">{match.label}</span>
      </label>
    ))}
  </fieldset>
);

type SearchRowProps = {
  error: string | undefined;
  busy: boolean;
  onSearch: (query: string) => void;
};

const SearchRow = ({ error, busy, onSearch }: SearchRowProps): ReactElement => {
  const [query, setQuery] = useState("");
  const canSearch = query.trim().length >= LIMITS.minQueryChars;
  // A too-short search still runs so the status region can say why nothing happened.
  const runSearch = (): void => {
    onSearch(query.trim());
  };
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
      <div className="flex-1">
        <TextField
          id="intake-place"
          label={FIELD_LABELS.place}
          hint={`Required. Type at least ${String(LIMITS.minQueryChars)} letters, then search. We use only the area, not your address, to look up live air quality.`}
          aria-required="true"
          value={query}
          maxLength={LIMITS.shortText}
          autoComplete="address-level2"
          onChange={(event) => {
            setQuery(event.target.value);
          }}
          onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
            if (event.key === "Enter") {
              event.preventDefault();
              runSearch();
            }
          }}
          {...(error === undefined ? {} : { error })}
        />
      </div>
      <Button
        variant="secondary"
        onClick={runSearch}
        busy={busy}
        busyLabel="Searching…"
        aria-disabled={!canSearch}
      >
        Search
      </Button>
    </div>
  );
};

const Picker = ({ place, error, onChange }: PlacePickerProps): ReactElement => {
  const { matches, busy, message, search, locate } = usePlaceSearch();
  return (
    <div className="flex flex-col gap-3">
      <SearchRow
        error={error}
        busy={busy}
        onSearch={(query) => {
          void search(query);
        }}
      />
      <Button
        variant="ghost"
        className="self-start"
        onClick={() => {
          locate(onChange);
        }}
      >
        <MapPinIcon className="size-4" />
        Use my current location
      </Button>
      <p role="status" className="text-sm text-ink-muted">
        {message}
      </p>
      {matches !== null && matches.length > 0 ? (
        <PlaceMatches matches={matches} selected={place} onChange={onChange} />
      ) : null}
      {place === null ? null : (
        <p className="text-sm font-medium text-ink">
          Selected: <span className="text-brand">{place.label}</span>
        </p>
      )}
    </div>
  );
};

/** Location step: search by name or share the device location; the chosen place is announced. */
export const PlacePicker = memo(Picker);
