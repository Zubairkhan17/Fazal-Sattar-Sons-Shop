import { z } from "zod";

export const supplierCreateSchema = z.object({
  name: z.string().trim().min(2, "Supplier name must be at least 2 characters.").max(120),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  address: z.string().trim().max(250).optional().or(z.literal("")),
  business_info: z.string().trim().max(250).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  opening_payable: z.coerce
    .number()
    .min(0, "Opening payable cannot be negative.")
    .default(0),
});

export const supplierUpdateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2, "Supplier name must be at least 2 characters.").max(120),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  address: z.string().trim().max(250).optional().or(z.literal("")),
  business_info: z.string().trim().max(250).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const purchaseCreateSchema = z
  .object({
    purchase_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid purchase date is required."),
    supplier_id: z.string().uuid("Please select a supplier."),
    marka_id: z.string().uuid("Please select a Rice Marka."),
    bags: z.coerce
      .number()
      .int("Purchase quantity must be a whole number of bags (no decimals).")
      .positive("Number of bags must be at least 1."),
    purchase_price_per_bag: z.coerce
      .number()
      .positive("Purchase price per bag must be greater than zero."),
    amount_paid: z.coerce
      .number()
      .min(0, "Amount paid cannot be negative.")
      .default(0),
    payment_method: z.enum(["cash", "bank", "other"]).default("cash"),
    reference_number: z.string().trim().max(100).optional().or(z.literal("")),
    notes: z.string().trim().max(500).optional().or(z.literal("")),
  })
  .refine(
    (data) => data.amount_paid <= Math.round(data.bags * data.purchase_price_per_bag * 100) / 100,
    {
      message: "Amount paid cannot exceed total purchase amount.",
      path: ["amount_paid"],
    }
  );
