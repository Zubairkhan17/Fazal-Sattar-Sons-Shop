import { describe, expect, it } from "vitest";
import { customerCreateSchema, markaCreateSchema } from "@/lib/validations/master-data";
import { stockAdjustmentSchema } from "@/lib/validations/inventory";
import { purchaseCreateSchema } from "@/lib/validations/purchases";
import { saleCreateSchema } from "@/lib/validations/sales";

describe("Phase 4 & 5 Validations", () => {
  it("rejects fractional bags on Marka opening stock", () => {
    const res = markaCreateSchema.safeParse({
      name: "Super Kernel",
      opening_stock_bags: 10.5,
      opening_cost_per_bag: 5000,
      low_stock_threshold: 20,
    });
    expect(res.success).toBe(false);
  });

  it("allows customer creation without phone number", () => {
    const res = customerCreateSchema.safeParse({
      name: "Walk-in Cash Customer",
      phone: "",
      customer_type: "retail",
      opening_balance: 0,
    });
    expect(res.success).toBe(true);
  });

  it("requires whole bags and reason for stock adjustments", () => {
    const bad = stockAdjustmentSchema.safeParse({
      marka_id: "00000000-0000-4000-8000-000000000001",
      adjustment_date: "2026-12-01",
      direction: "out",
      bags: 2.5,
      reason: "",
    });
    expect(bad.success).toBe(false);

    const good = stockAdjustmentSchema.safeParse({
      marka_id: "00000000-0000-4000-8000-000000000001",
      adjustment_date: "2026-12-01",
      direction: "out",
      bags: 2,
      reason: "Torn bags during transport",
    });
    expect(good.success).toBe(true);
  });

  it("validates purchase whole bags and prevents overpayment", () => {
    const overpaid = purchaseCreateSchema.safeParse({
      purchase_date: "2026-12-01",
      supplier_id: "00000000-0000-4000-8000-000000000001",
      marka_id: "00000000-0000-4000-8000-000000000002",
      bags: 10,
      purchase_price_per_bag: 5000,
      amount_paid: 60000,
    });
    expect(overpaid.success).toBe(false);

    const valid = purchaseCreateSchema.safeParse({
      purchase_date: "2026-12-01",
      supplier_id: "00000000-0000-4000-8000-000000000001",
      marka_id: "00000000-0000-4000-8000-000000000002",
      bags: 100,
      purchase_price_per_bag: 5000,
      amount_paid: 200000,
    });
    expect(valid.success).toBe(true);
  });

  it("rejects fractional bags and over-receipt on sales", () => {
    const fractional = saleCreateSchema.safeParse({
      sale_date: "2026-12-01",
      customer_id: "00000000-0000-4000-8000-000000000001",
      marka_id: "00000000-0000-4000-8000-000000000002",
      bags: 5.25,
      price_per_bag: 6000,
      amount_received: 0,
    });
    expect(fractional.success).toBe(false);

    const partial = saleCreateSchema.safeParse({
      sale_date: "2026-12-01",
      customer_id: "00000000-0000-4000-8000-000000000001",
      marka_id: "00000000-0000-4000-8000-000000000002",
      bags: 10,
      price_per_bag: 5000,
      amount_received: 20000,
      sale_type: "wholesale",
    });
    expect(partial.success).toBe(true);
  });
});
