import type { ReactElement } from "react";

import { COOKING_LABELS, HEATING_LABELS, HOME_TYPE_LABELS, optionsOf } from "@/lib/labels";

import { EnumSelect } from "./EnumSelect";
import { bind, memoGroup, type FieldGroupProps } from "./fieldProps";
import { NumberField } from "./NumberField";

const HOME_OPTIONS = optionsOf(HOME_TYPE_LABELS);
const HEATING_OPTIONS = optionsOf(HEATING_LABELS);
const COOKING_OPTIONS = optionsOf(COOKING_LABELS);

const Home = ({ values, errors, setValue }: FieldGroupProps): ReactElement => (
  <div className="grid gap-4 sm:grid-cols-2">
    <EnumSelect
      {...bind("homeType", errors)}
      options={HOME_OPTIONS}
      value={values.homeType}
      onSelect={(value) => {
        setValue("homeType", value);
      }}
    />
    <NumberField
      {...bind("rooms", errors)}
      value={values.rooms}
      onChange={(value) => {
        setValue("rooms", value);
      }}
    />
    <NumberField
      {...bind("purifiers", errors)}
      value={values.purifiers}
      onChange={(value) => {
        setValue("purifiers", value);
      }}
    />
    <EnumSelect
      {...bind("heating", errors)}
      options={HEATING_OPTIONS}
      value={values.heating}
      onSelect={(value) => {
        setValue("heating", value);
      }}
    />
    <EnumSelect
      {...bind("cookingFuel", errors)}
      options={COOKING_OPTIONS}
      value={values.cookingFuel}
      onSelect={(value) => {
        setValue("cookingFuel", value);
      }}
    />
  </div>
);

/** The home: what can be sealed, cleaned and swapped indoors. */
export const HomeFields = memoGroup(Home, [
  "homeType",
  "rooms",
  "purifiers",
  "heating",
  "cookingFuel",
]);
