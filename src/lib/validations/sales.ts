import { z } from "zod";

export const saleCreateSchema = z
  .object({
    sale_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid sale date is required."),
    customer_id: z.string().uuid("Please select a customer."),
    marka_id: z.string().uuid("Please select a Rice Marka."),
    bags: z.coerce
      .number()
      .int("Number of bags must be a whole number (no fractional bags).")
      .positive("Number of bags must be at least 1."),
    price_per_bag: z.coerce
      .number()
      .positive("Selling price per bag must be greater than zero."),
    amount_received: z.coerce
      .number()
      .min(0, "Amount received cannot be negative.")
      .default(0),
    sale_type: z.enum(["wholesale", "retail"]).default("wholesale"),
    payment_method: z.enum(["cash", "bank", "other"]).default("cash"),
    notes: z.string().trim().max(500).optional().or(z.literal("")),
  })
  .refine(
    (data) => data.amount_received <= Math.round(data.bags * data.price_per_bag * 100) / 100,
    {
      message: "Amount received cannot exceed total sale amount.",
      path: ["amount_received"],
    }
  );
