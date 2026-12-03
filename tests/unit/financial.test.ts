import { describe, expect, it } from "vitest";
import {
  addPKR,
  formatPKR,
  multiplyQtyByPKR,
  subtractPKR,
  sumPKR,
  toPaisas,
} from "@/lib/money";
import { bagsToKg, formatBagsWithKg, KG_PER_BAG } from "@/lib/units";
import {
  applyNegativeAdjustmentToCost,
  applyPositiveAdjustmentToCost,
  applyPurchaseToCost,
  applySaleToCost,
} from "@/lib/costing";
import { buildRunningLedger } from "@/lib/ledger";
import { aggregateMarkaSales, computeProfitAndLoss } from "@/lib/reports";

describe("Money & PKR arithmetic", () => {
  it("eliminates floating-point drift on decimal additions", () => {
    expect(addPKR(0.1, 0.2)).toBe(0.3);
    expect(toPaisas("50,000.50")).toBe(5000050);
  });

  it("formats PKR cleanly with whole rupees by default", () => {
    expect(formatPKR(50000)).toBe("Rs. 50,000");
    expect(formatPKR(50000.5)).toBe("Rs. 50,000.50");
    expect(formatPKR(-1500)).toBe("-Rs. 1,500");
  });

  it("multiplies whole bags by unit price exactly", () => {
    expect(multiplyQtyByPKR(100, 5000)).toBe(500000);
    expect(() => multiplyQtyByPKR(1.5, 5000)).toThrow();
  });

  it("sums and subtracts PKR amounts accurately", () => {
    expect(sumPKR([50000, 20000, 10000])).toBe(80000);
    expect(subtractPKR(50000, 20000)).toBe(30000);
  });
});

describe("Units (1 Bori = 20 KG)", () => {
  it("converts bags to kilograms correctly", () => {
    expect(KG_PER_BAG).toBe(20);
    expect(bagsToKg(100)).toBe(2000);
    expect(formatBagsWithKg(100)).toBe("100 Boriyan (2,000 kg)");
    expect(formatBagsWithKg(1)).toBe("1 Bori (20 kg)");
  });
});

describe("Perpetual Weighted Average Cost & SRS Scenarios A, B, F", () => {
  it("Scenario A + B + F: Purchase 100 @ 5,000, Sell 10 @ 6,000", () => {
    const initial = { stockBags: 0, totalInventoryCost: 0, avgCostPerBag: 0 };

    // Scenario A: Purchase 100 bags of Super Kernel at Rs. 5,000
    const afterPurchase = applyPurchaseToCost(initial, 100, 5000);
    expect(afterPurchase.stockBags).toBe(100);
    expect(afterPurchase.totalInventoryCost).toBe(500000);
    expect(afterPurchase.avgCostPerBag).toBe(5000);

    // Scenario B & F: Sell 10 bags at Rs. 6,000
    const revenue = multiplyQtyByPKR(10, 6000);
    const saleResult = applySaleToCost(afterPurchase, 10);
    const grossProfit = subtractPKR(revenue, saleResult.cogs);

    expect(revenue).toBe(60000);
    expect(saleResult.cogs).toBe(50000);
    expect(grossProfit).toBe(10000);
    expect(saleResult.nextState.stockBags).toBe(90);
    expect(saleResult.nextState.totalInventoryCost).toBe(450000);
  });

  it("recomputes weighted average across multiple purchase prices", () => {
    let state = { stockBags: 0, totalInventoryCost: 0, avgCostPerBag: 0 };
    state = applyPurchaseToCost(state, 10, 4000); // 40,000
    state = applyPurchaseToCost(state, 10, 6000); // +60,000 = 100,000 / 20 = 5,000
    expect(state.avgCostPerBag).toBe(5000);
    expect(state.stockBags).toBe(20);

    const sale = applySaleToCost(state, 5);
    expect(sale.cogs).toBe(25000);
    expect(sale.nextState.stockBags).toBe(15);
    expect(sale.nextState.totalInventoryCost).toBe(75000);
  });

  it("blocks sales exceeding available stock", () => {
    const state = { stockBags: 5, totalInventoryCost: 25000, avgCostPerBag: 5000 };
    expect(() => applySaleToCost(state, 6)).toThrow(/Insufficient stock/);
  });

  it("handles positive and negative stock adjustments accurately", () => {
    let state = { stockBags: 0, totalInventoryCost: 0, avgCostPerBag: 0 };
    state = applyPositiveAdjustmentToCost(state, 20, 4500);
    expect(state.stockBags).toBe(20);
    expect(state.totalInventoryCost).toBe(90000);

    const loss = applyNegativeAdjustmentToCost(state, 2);
    expect(loss.adjustmentLoss).toBe(9000);
    expect(loss.nextState.stockBags).toBe(18);
    expect(loss.nextState.totalInventoryCost).toBe(81000);
  });
});

describe("Customer Khata / Running Ledger (Scenarios C & D)", () => {
  it("preserves original sale, initial payment, and subsequent payment with exact running balances", () => {
    const ledger = buildRunningLedger({
      openingBalance: 0,
      entries: [
        {
          id: "sale-1",
          date: "2026-02-01",
          createdAt: "2026-02-01T10:00:00Z",
          type: "sale",
          referenceNumber: "INV-2026-00001",
          description: "Ali rice purchase",
          debit: 50000,
          credit: 0,
        },
        {
          id: "pay-1",
          date: "2026-02-01",
          createdAt: "2026-02-01T10:00:01Z",
          type: "payment",
          referenceNumber: "RCP-2026-00001",
          description: "Initial payment",
          debit: 0,
          credit: 20000,
        },
        {
          id: "pay-2",
          date: "2026-02-11",
          createdAt: "2026-02-11T14:00:00Z",
          type: "payment",
          referenceNumber: "RCP-2026-00002",
          description: "Subsequent payment",
          debit: 0,
          credit: 10000,
        },
      ],
    });

    expect(ledger.rows).toHaveLength(3);
    expect(ledger.rows[0].runningBalance).toBe(50000);
    expect(ledger.rows[1].runningBalance).toBe(30000);
    expect(ledger.rows[2].runningBalance).toBe(20000);
    expect(ledger.totalDebit).toBe(50000);
    expect(ledger.totalCredit).toBe(30000);
    expect(ledger.closingBalance).toBe(20000);
  });

  it("carries brought-forward balance accurately when filtered by date range", () => {
    const ledger = buildRunningLedger({
      openingBalance: 0,
      fromDate: "2026-02-10",
      entries: [
        {
          id: "sale-1",
          date: "2026-02-01",
          createdAt: "2026-02-01T10:00:00Z",
          type: "sale",
          referenceNumber: "INV-1",
          description: "Sale",
          debit: 50000,
          credit: 0,
        },
        {
          id: "pay-1",
          date: "2026-02-01",
          createdAt: "2026-02-01T10:00:01Z",
          type: "payment",
          referenceNumber: "RCP-1",
          description: "Initial payment",
          debit: 0,
          credit: 20000,
        },
        {
          id: "pay-2",
          date: "2026-02-11",
          createdAt: "2026-02-11T14:00:00Z",
          type: "payment",
          referenceNumber: "RCP-2",
          description: "Subsequent payment",
          debit: 0,
          credit: 10000,
        },
      ],
    });

    expect(ledger.broughtForwardBalance).toBe(30000);
    expect(ledger.rows).toHaveLength(1);
    expect(ledger.rows[0].runningBalance).toBe(20000);
    expect(ledger.closingBalance).toBe(20000);
  });
});

describe("Weekly Sales & Profit/Loss Reports (Scenarios E & F)", () => {
  it("Scenario E: aggregates Marka-wise bags sold and total revenue accurately", () => {
    const result = aggregateMarkaSales([
      {
        id: "s1",
        customer_id: "c1",
        customer_name: "Ali",
        total_amount: 600000,
        amount_received: 600000,
        remaining_balance: 0,
        items: [
          {
            marka_id: "m1",
            marka_name: "Super Kernel",
            bags: 120,
            line_total: 600000,
            cost_of_goods_sold: 480000,
          },
        ],
      },
      {
        id: "s2",
        customer_id: "c2",
        customer_name: "Bilal",
        total_amount: 535000,
        amount_received: 300000,
        remaining_balance: 235000,
        items: [
          {
            marka_id: "m2",
            marka_name: "1121",
            bags: 75,
            line_total: 375000,
            cost_of_goods_sold: 300000,
          },
          {
            marka_id: "m3",
            marka_name: "IRRI-6",
            bags: 40,
            line_total: 160000,
            cost_of_goods_sold: 120000,
          },
        ],
      },
    ]);

    expect(result.totalBags).toBe(235);
    expect(result.totalRevenue).toBe(1135000);
    expect(result.rows.find((r) => r.markaName === "Super Kernel")?.bagsSold).toBe(120);
    expect(result.rows.find((r) => r.markaName === "1121")?.bagsSold).toBe(75);
    expect(result.rows.find((r) => r.markaName === "IRRI-6")?.bagsSold).toBe(40);
  });

  it("Scenario F: computes Gross Profit, Net Profit, and Remaining Inventory Valuation", () => {
    const pnl = computeProfitAndLoss({
      salesRevenue: 60000,
      costOfGoodsSold: 50000,
      operatingExpenses: 2500,
      remainingInventoryValuation: 450000,
      totalStockBags: 90,
    });

    expect(pnl.grossProfit).toBe(10000);
    expect(pnl.netOperatingProfit).toBe(7500);
    expect(pnl.remainingInventoryValuation).toBe(450000);
    expect(pnl.totalStockBags).toBe(90);
  });
});
