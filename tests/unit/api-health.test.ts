import { describe, expect, it } from "vitest";
import { GET as healthGet } from "@/app/api/health/route";
import { createCustomerAction } from "@/actions/customers";
import { createMarkaAction } from "@/actions/markas";
import { recordSaleAction } from "@/actions/sales";
import { recordPurchaseAction } from "@/actions/purchases";
import { recordCustomerPaymentAction } from "@/actions/payments";
import { recordStockAdjustmentAction } from "@/actions/inventory";
import { createExpenseAction } from "@/actions/expenses";
import { createSupplierAction } from "@/actions/suppliers";

describe("API Health & Server Action Guards", () => {
  it("GET /api/health returns valid JSON status", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(["connected", "not_configured"]).toContain(body.database);
  });

  it("all server actions validate input and return structured ActionResult without throwing", async () => {
    const results = await Promise.all([
      createCustomerAction({ name: "A" }),
      createMarkaAction({ name: "S", opening_stock_bags: 0, opening_cost_per_bag: 0, low_stock_threshold: 10 }),
      recordSaleAction({ bags: 1.5 }),
      recordPurchaseAction({ bags: -1 }),
      recordCustomerPaymentAction({ amount: 0 }),
      recordStockAdjustmentAction({ bags: 0 }),
      createExpenseAction({ amount: -10 }),
      createSupplierAction({ name: "X" }),
    ]);

    for (const r of results) {
      expect(r.success).toBe(false);
      expect(typeof r.error).toBe("string");
      expect((r.error ?? "").length).toBeGreaterThan(0);
    }
  });
});
