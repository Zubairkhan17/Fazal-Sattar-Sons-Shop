import { fromPaisas, multiplyQtyByPKR, toPaisas } from "./money";

/**
 * Perpetual Weighted Average Cost (WAC) engine per Rice Marka.
 * Mirrors the exact PostgreSQL RPC transaction logic so unit tests
 * and UI previews match database calculations 1-to-1.
 */

export interface MarkaCostState {
  stockBags: number;
  totalInventoryCost: number;
  avgCostPerBag: number;
}

export interface SaleCostResult {
  nextState: MarkaCostState;
  cogs: number;
  unitCostUsed: number;
}

export interface NegativeAdjustmentResult {
  nextState: MarkaCostState;
  adjustmentLoss: number;
  unitCostUsed: number;
}

/**
 * Computes updated WAC state when purchasing whole bags at a unit purchase price.
 */
export function applyPurchaseToCost(
  state: MarkaCostState,
  purchasedBags: number,
  purchasePricePerBag: number
): MarkaCostState {
  if (!Number.isInteger(purchasedBags) || purchasedBags <= 0) {
    throw new Error("Purchased bags must be a positive whole number.");
  }
  const purchaseTotal = multiplyQtyByPKR(purchasedBags, purchasePricePerBag);
  if (purchaseTotal < 0) {
    throw new Error("Purchase price cannot be negative.");
  }

  const nextStock = state.stockBags + purchasedBags;
  const nextTotalCost = fromPaisas(toPaisas(state.totalInventoryCost) + toPaisas(purchaseTotal));
  const nextAvgCost = nextStock > 0 ? Math.round((nextTotalCost / nextStock) * 10000) / 10000 : 0;

  return {
    stockBags: nextStock,
    totalInventoryCost: nextTotalCost,
    avgCostPerBag: nextAvgCost,
  };
}

/**
 * Computes COGS and updated WAC state when selling whole bags.
 * Prevents negative inventory and clears residual rounding dust if stock reaches zero.
 */
export function applySaleToCost(state: MarkaCostState, soldBags: number): SaleCostResult {
  if (!Number.isInteger(soldBags) || soldBags <= 0) {
    throw new Error("Sold bags must be a positive whole number.");
  }
  if (soldBags > state.stockBags) {
    throw new Error(
      `Insufficient stock: requested ${soldBags} bags, only ${state.stockBags} available.`
    );
  }

  const unitCostUsed = state.stockBags > 0 ? state.totalInventoryCost / state.stockBags : 0;
  const cogsPaisas = Math.round(soldBags * unitCostUsed * 100);
  const cogs = fromPaisas(cogsPaisas);

  const nextStock = state.stockBags - soldBags;
  const remainingPaisas = Math.max(0, toPaisas(state.totalInventoryCost) - cogsPaisas);
  const nextTotalCost = nextStock === 0 ? 0 : fromPaisas(remainingPaisas);
  const nextAvgCost =
    nextStock > 0 ? Math.round((nextTotalCost / nextStock) * 10000) / 10000 : 0;

  return {
    nextState: {
      stockBags: nextStock,
      totalInventoryCost: nextTotalCost,
      avgCostPerBag: nextAvgCost,
    },
    cogs,
    unitCostUsed: Math.round(unitCostUsed * 10000) / 10000,
  };
}

/**
 * Applies a positive stock adjustment (opening stock or found stock) at a specified unit cost.
 */
export function applyPositiveAdjustmentToCost(
  state: MarkaCostState,
  addedBags: number,
  unitCostPerBag: number
): MarkaCostState {
  return applyPurchaseToCost(state, addedBags, unitCostPerBag);
}

/**
 * Applies a negative stock adjustment (spillage, damage, shortage) at current average cost.
 */
export function applyNegativeAdjustmentToCost(
  state: MarkaCostState,
  removedBags: number
): NegativeAdjustmentResult {
  const result = applySaleToCost(state, removedBags);
  return {
    nextState: result.nextState,
    adjustmentLoss: result.cogs,
    unitCostUsed: result.unitCostUsed,
  };
}
