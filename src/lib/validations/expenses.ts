import { z } from "zod";

export const expenseCreateSchema = z.object({
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid expense date is required."),
  category_id: z.string().uuid("Please select an expense category."),
  amount: z.coerce.number().positive("Expense amount must be greater than zero."),
  description: z.string().trim().min(2, "Description is required.").max(250),
  payment_method: z.enum(["cash", "bank", "other"]).default("cash"),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

export const expenseUpdateSchema = expenseCreateSchema.extend({
  id: z.string().uuid(),
  edit_reason: z.string().trim().min(2, "Please provide a reason for editing this expense.").max(250),
});

export const expenseCategorySchema = z.object({
  name: z.string().trim().min(2, "Category name must be at least 2 characters.").max(60),
});

export const businessSettingsSchema = z.object({
  business_name: z.string().trim().min(2, "Business name is required.").max(120),
  tagline: z.string().trim().max(150).optional().or(z.literal("")),
  phone: z.string().trim().max(50).optional().or(z.literal("")),
  address: z.string().trim().max(250).optional().or(z.literal("")),
  default_low_stock_threshold: z.coerce.number().int().min(0),
});
