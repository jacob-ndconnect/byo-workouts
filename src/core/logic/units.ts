const LB_TO_KG = 0.453592;
const MILES_TO_METERS = 1609.344;
const MINUTES_TO_SECONDS = 60;

/** What the user types and reads. Stored weight stays in kilograms. */
export type WeightUnit = "lb" | "kg";

function roundTo(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

function round3(value: number): number {
  return roundTo(value, 3);
}

/** Trim trailing zeros so 80.00 reads as 80 and 82.50 as 82.5. */
function formatDecimal(value: number, places: number): string {
  const text = roundTo(value, places).toFixed(places);
  return text.replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
}

export function lbToKg(lb: number): number {
  return round3(lb * LB_TO_KG);
}

/**
 * Pounds for display. Stored kilograms are rounded to 0.001 kg, about 0.002 lb.
 * Rounding to 2 decimals puts 80 lb (stored as 36.287 kg) back to 80 instead of 79.999.
 */
export function kgToLb(kg: number): number {
  return roundTo(kg / LB_TO_KG, 2);
}

export function weightToKg(value: number, unit: WeightUnit): number {
  return unit === "kg" ? round3(value) : lbToKg(value);
}

export function formatWeightFromKg(kg: number, unit: WeightUnit): string {
  if (unit === "kg") return formatDecimal(kg, 3);
  return formatDecimal(kgToLb(kg), 2);
}

export function milesToMeters(miles: number): number {
  return round3(miles * MILES_TO_METERS);
}

export function metersToMiles(meters: number): number {
  return round3(meters / MILES_TO_METERS);
}

export function minutesToSeconds(minutes: number): number {
  return round3(minutes * MINUTES_TO_SECONDS);
}

export function secondsToMinutes(seconds: number): number {
  return round3(seconds / MINUTES_TO_SECONDS);
}
