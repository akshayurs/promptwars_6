import type { ReactElement } from "react";

import { LIMITS } from "@/lib/constants";
import { COOKING_LABELS, HEATING_LABELS, HOME_TYPE_LABELS, optionsOf } from "@/lib/labels";

import { EnumSelect } from "./EnumSelect";
import { bind, type FieldGroupProps } from "./fieldProps";
import { NumberField } from "./NumberField";

const HOME_OPTIONS = optionsOf(HOME_TYPE_LABELS);
const HEATING_OPTIONS = optionsOf(HEATING_LABELS);
const COOKING_OPTIONS = optionsOf(COOKING_LABELS);

/** The home: what can be sealed, cleaned and swapped indoors. */
export const HomeFields = ({ values, errors, setValue }: FieldGroupProps): ReactElement => (
  <div className="grid gap-4 sm:grid-cols-2">
    <EnumSelect
      {...bind("homeType", errors)}
      label="Home type"
      options={HOME_OPTIONS}
      value={values.homeType}
      onSelect={(value) => {
        setValue("homeType", value);
      }}
    />
    <NumberField
      {...bind("rooms", errors)}
      label="Rooms (bedrooms and living rooms)"
      max={LIMITS.maxRooms}
      value={values.rooms}
      onChange={(value) => {
        setValue("rooms", value);
      }}
    />
    <NumberField
      {...bind("purifiers", errors)}
      label="Air purifiers you own"
      max={LIMITS.maxPurifiers}
      value={values.purifiers}
      onChange={(value) => {
        setValue("purifiers", value);
      }}
    />
    <EnumSelect
      {...bind("heating", errors)}
      label="Main heating in winter"
      options={HEATING_OPTIONS}
      value={values.heating}
      onSelect={(value) => {
        setValue("heating", value);
      }}
    />
    <EnumSelect
      {...bind("cookingFuel", errors)}
      label="Main cooking fuel"
      options={COOKING_OPTIONS}
      value={values.cookingFuel}
      onSelect={(value) => {
        setValue("cookingFuel", value);
      }}
    />
  </div>
);
