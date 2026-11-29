import type { ReactElement } from "react";

import type { EditableKey } from "@/lib/intakeForm";
import { COMMUTE_MODE_OPTIONS, EXERCISE_LABELS, optionsOf } from "@/lib/labels";

import { EnumSelect } from "./EnumSelect";
import { bind, memoGroup, type FieldGroupProps } from "./fieldProps";
import { NumberField } from "./NumberField";

const EXERCISE_OPTIONS = optionsOf(EXERCISE_LABELS);

type Trip = {
  mode: "commuteMode" | "schoolRunMode";
  km: "commuteKm" | "schoolRunKm";
  days: "commuteDays" | "schoolRunDays";
};

const TRIPS: readonly Trip[] = [
  { mode: "commuteMode", km: "commuteKm", days: "commuteDays" },
  { mode: "schoolRunMode", km: "schoolRunKm", days: "schoolRunDays" },
];

/** One regular trip: its mode, then distance and frequency once a mode is chosen. */
const TripFields = ({
  trip,
  values,
  errors,
  setValue,
}: FieldGroupProps & { trip: Trip }): ReactElement => (
  <>
    <EnumSelect
      {...bind(trip.mode, errors)}
      options={COMMUTE_MODE_OPTIONS}
      value={values[trip.mode]}
      onSelect={(value) => {
        setValue(trip.mode, value);
      }}
    />
    {values[trip.mode] === "none" ? null : (
      <div className="grid grid-cols-2 gap-4">
        <NumberField
          {...bind(trip.km, errors)}
          decimals
          value={values[trip.km]}
          onChange={(value) => {
            setValue(trip.km, value);
          }}
        />
        <NumberField
          {...bind(trip.days, errors)}
          value={values[trip.days]}
          onChange={(value) => {
            setValue(trip.days, value);
          }}
        />
      </div>
    )}
  </>
);

const Travel = (props: FieldGroupProps): ReactElement => (
  <div className="grid gap-4 sm:grid-cols-2">
    {TRIPS.map((trip) => (
      <TripFields key={trip.mode} trip={trip} {...props} />
    ))}
    <EnumSelect
      {...bind("exerciseTime", props.errors)}
      options={EXERCISE_OPTIONS}
      value={props.values.exerciseTime}
      onSelect={(value) => {
        props.setValue("exerciseTime", value);
      }}
    />
  </div>
);

const TRAVEL_KEYS: readonly EditableKey[] = [
  ...TRIPS.flatMap((trip) => [trip.mode, trip.km, trip.days]),
  "exerciseTime",
];

/** Daily trips and outdoor time: the biggest levers on both exposure and emissions. */
export const TravelFields = memoGroup(Travel, TRAVEL_KEYS);
