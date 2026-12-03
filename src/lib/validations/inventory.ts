import { z } from "zod";

export const stockAdjustmentSchema = z.object({
  marka_id: z.string().uuid("Please select a Rice Marka."),
  adjustment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date is required."),
  direction: z.enum(["in", "out"]),
  bags: z.coerce
    .number()
    .int("Adjustment must be a whole number of bags.")
    .positive("Quantity must be at least 1 bag."),
  unit_cost: z.coerce
    .number()
    .min(0, "Unit cost cannot be negative.")
    .optional(),
  reason: z.string().trim().min(3, "Please provide a clear reason for this adjustment.").max(250),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});
