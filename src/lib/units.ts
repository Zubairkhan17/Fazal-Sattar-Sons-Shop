/**
 * Primary inventory & sales unit helpers.
 * Standard business rule: 1 Bori (Bag) = 20 KG.
 */

export const KG_PER_BAG = 20;

/**
 * Converts a whole number of bags (Boriyan) into kilograms.
 */
export function bagsToKg(bags: number): number {
  return bags * KG_PER_BAG;
}

/**
 * Formats bag count with secondary KG conversion, e.g. "100 Boriyan (2,000 kg)".
 */
export function formatBagsWithKg(bags: number): string {
  const kg = bagsToKg(bags);
  const bagLabel = Math.abs(bags) === 1 ? "Bori" : "Boriyan";
  const formattedBags = new Intl.NumberFormat("en-PK").format(bags);
  const formattedKg = new Intl.NumberFormat("en-PK").format(kg);
  return `${formattedBags} ${bagLabel} (${formattedKg} kg)`;
}

/**
 * Formats compact bag count, e.g. "100 bags".
 */
export function formatBags(bags: number): string {
  const label = Math.abs(bags) === 1 ? "bag" : "bags";
  return `${new Intl.NumberFormat("en-PK").format(bags)} ${label}`;
}
