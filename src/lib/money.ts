/**
 * Exact monetary arithmetic in integer paisas (1 PKR = 100 paisas)
 * to eliminate IEEE-754 floating-point rounding bugs in financial calculations.
 */

const PAISAS_PER_PKR = 100;

export type MoneyInput = number | string;

/**
 * Parses a rupee amount (number or numeric string) into integer paisas.
 * Throws if the value is not a finite number.
 */
export function toPaisas(amount: MoneyInput): number {
  if (typeof amount === "string") {
    const cleaned = amount.trim().replace(/,/g, "");
    if (!cleaned) return 0;
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed)) {
      throw new Error(`Invalid monetary string: "${amount}"`);
    }
    return Math.round(parsed * PAISAS_PER_PKR);
  }
  if (!Number.isFinite(amount)) {
    throw new Error(`Invalid monetary number: ${amount}`);
  }
  return Math.round(amount * PAISAS_PER_PKR);
}

/**
 * Converts integer paisas back to a standard 2-decimal rupee number.
 */
export function fromPaisas(paisas: number): number {
  return Math.round(paisas) / PAISAS_PER_PKR;
}

/**
 * Normalizes a monetary value to exact 2-decimal precision.
 */
export function roundPKR(amount: MoneyInput): number {
  return fromPaisas(toPaisas(amount));
}

export function addPKR(a: MoneyInput, b: MoneyInput): number {
  return fromPaisas(toPaisas(a) + toPaisas(b));
}

export function subtractPKR(a: MoneyInput, b: MoneyInput): number {
  return fromPaisas(toPaisas(a) - toPaisas(b));
}

export function sumPKR(amounts: MoneyInput[]): number {
  const totalPaisas = amounts.reduce<number>((acc, val) => acc + toPaisas(val), 0);
  return fromPaisas(totalPaisas);
}

/**
 * Multiplies a whole quantity (e.g., bags) by a unit price in PKR.
 */
export function multiplyQtyByPKR(quantity: number, unitPrice: MoneyInput): number {
  if (!Number.isInteger(quantity)) {
    throw new Error(`Quantity must be a whole integer, received ${quantity}`);
  }
  return fromPaisas(quantity * toPaisas(unitPrice));
}

/**
 * Formats an amount in Pakistani Rupees (e.g., "Rs. 50,000" or "Rs. 50,000.50").
 */
export function formatPKR(
  amount: MoneyInput,
  options: { showDecimals?: boolean; prefix?: string } = {}
): string {
  const { showDecimals, prefix = "Rs. " } = options;
  const paisas = toPaisas(amount);
  const isNegative = paisas < 0;
  const absRupees = fromPaisas(Math.abs(paisas));
  const hasFractionalPaisa = Math.abs(paisas) % PAISAS_PER_PKR !== 0;

  const useDecimals = showDecimals ?? hasFractionalPaisa;
  const formatted = new Intl.NumberFormat("en-PK", {
    minimumFractionDigits: useDecimals ? 2 : 0,
    maximumFractionDigits: useDecimals ? 2 : 0,
  }).format(absRupees);

  return `${isNegative ? "-" : ""}${prefix}${formatted}`;
}
