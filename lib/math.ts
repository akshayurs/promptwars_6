/** Rounds to one decimal place, the precision every reading and kilogram figure is shown at. */
export const oneDecimal = (value: number): number => Math.round(value * 10) / 10;
