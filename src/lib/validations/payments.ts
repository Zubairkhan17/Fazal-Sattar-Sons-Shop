import { z } from "zod";

export const customerPaymentCreateSchema = z.object({
  customer_id: z.string().uuid("Please select a customer."),
  payment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid payment date is required."),
  amount: z.coerce
    .number()
    .positive("Payment amount must be greater than zero."),
  payment_method: z.enum(["cash", "bank", "other"]).default("cash"),
  reference_number: z.string().trim().max(100).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const supplierPaymentCreateSchema = z.object({
  supplier_id: z.string().uuid("Please select a supplier."),
  payment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid payment date is required."),
  amount: z.coerce
    .number()
    .positive("Payment amount must be greater than zero."),
  payment_method: z.enum(["cash", "bank", "other"]).default("cash"),
  reference_number: z.string().trim().max(100).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});
