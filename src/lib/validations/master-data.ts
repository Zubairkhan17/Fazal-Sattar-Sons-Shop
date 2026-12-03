import { z } from "zod";

export const markaCreateSchema = z.object({
  name: z.string().trim().min(2, "Marka name must be at least 2 characters.").max(80),
  description: z.string().trim().max(250).optional().or(z.literal("")),
  opening_stock_bags: z.coerce
    .number()
    .int("Opening stock must be a whole number of bags (no decimals).")
    .min(0, "Opening stock cannot be negative."),
  opening_cost_per_bag: z.coerce
    .number()
    .min(0, "Opening cost per bag cannot be negative."),
  low_stock_threshold: z.coerce
    .number()
    .int("Threshold must be a whole number of bags.")
    .min(0, "Threshold cannot be negative."),
});

export const markaUpdateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2, "Marka name must be at least 2 characters.").max(80),
  description: z.string().trim().max(250).optional().or(z.literal("")),
  low_stock_threshold: z.coerce
    .number()
    .int("Threshold must be a whole number of bags.")
    .min(0, "Threshold cannot be negative."),
});

export const customerCreateSchema = z.object({
  name: z.string().trim().min(2, "Customer name must be at least 2 characters.").max(120),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  address: z.string().trim().max(250).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  customer_type: z.enum(["wholesale", "retail", "other"]),
  opening_balance: z.coerce
    .number()
    .min(0, "Opening balance cannot be negative.")
    .default(0),
  confirm_duplicate: z.boolean().optional(),
});

export const customerUpdateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2, "Customer name must be at least 2 characters.").max(120),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  address: z.string().trim().max(250).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
  customer_type: z.enum(["wholesale", "retail", "other"]),
});
