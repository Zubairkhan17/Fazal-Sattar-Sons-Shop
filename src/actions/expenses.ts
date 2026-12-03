"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedClient } from "@/lib/supabase/auth-guard";
import {
  expenseCategorySchema,
  expenseCreateSchema,
  expenseUpdateSchema,
} from "@/lib/validations/expenses";
import type { ActionResult } from "@/actions/markas";

export async function createExpenseAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const parsed = expenseCreateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid expense details.",
    };
  }

  try {
    const { supabase, user } = await requireAuthenticatedClient();
    const amount = Math.round(parsed.data.amount * 100) / 100;

    const { data, error } = await supabase
      .from("expenses")
      .insert({
        expense_date: parsed.data.expense_date,
        category_id: parsed.data.category_id,
        amount,
        description: parsed.data.description,
        payment_method: parsed.data.payment_method,
        notes: parsed.data.notes?.trim() || null,
        created_by: user.id,
      })
      .select("id")
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: "CREATE_EXPENSE",
      entity_type: "expense",
      entity_id: data.id,
      new_data: {
        expense_date: parsed.data.expense_date,
        amount,
        description: parsed.data.description,
      },
    });

    revalidatePath("/expenses");
    revalidatePath("/reports");
    revalidatePath("/");
    return { success: true, data: { id: data.id } };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to record expense.",
    };
  }
}

export async function updateExpenseAction(input: unknown): Promise<ActionResult> {
  const parsed = expenseUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid expense details.",
    };
  }

  try {
    const { supabase, user } = await requireAuthenticatedClient();
    const { data: oldRow, error: fetchErr } = await supabase
      .from("expenses")
      .select("*")
      .eq("id", parsed.data.id)
      .single();

    if (fetchErr || !oldRow) {
      return { success: false, error: "Expense record not found." };
    }
    if (oldRow.status === "reversed") {
      return { success: false, error: "Reversed expenses cannot be edited." };
    }

    const amount = Math.round(parsed.data.amount * 100) / 100;
    const { error } = await supabase
      .from("expenses")
      .update({
        expense_date: parsed.data.expense_date,
        category_id: parsed.data.category_id,
        amount,
        description: parsed.data.description,
        payment_method: parsed.data.payment_method,
        notes: parsed.data.notes?.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.id);

    if (error) {
      return { success: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: "UPDATE_EXPENSE",
      entity_type: "expense",
      entity_id: parsed.data.id,
      reason: parsed.data.edit_reason,
      old_data: oldRow,
      new_data: {
        expense_date: parsed.data.expense_date,
        category_id: parsed.data.category_id,
        amount,
        description: parsed.data.description,
      },
    });

    revalidatePath("/expenses");
    revalidatePath("/reports");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update expense.",
    };
  }
}

export async function reverseExpenseAction(
  expenseId: string,
  reason: string
): Promise<ActionResult> {
  if (!reason.trim()) {
    return { success: false, error: "Reversal reason is required." };
  }

  try {
    const { supabase, user } = await requireAuthenticatedClient();
    const { error } = await supabase
      .from("expenses")
      .update({
        status: "reversed",
        reversal_reason: reason.trim(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", expenseId)
      .eq("status", "active");

    if (error) {
      return { success: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: "REVERSE_EXPENSE",
      entity_type: "expense",
      entity_id: expenseId,
      reason: reason.trim(),
    });

    revalidatePath("/expenses");
    revalidatePath("/reports");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to reverse expense.",
    };
  }
}

export async function createExpenseCategoryAction(input: unknown): Promise<ActionResult> {
  const parsed = expenseCategorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid category name.",
    };
  }

  try {
    const { supabase } = await requireAuthenticatedClient();
    const { error } = await supabase
      .from("expense_categories")
      .insert({ name: parsed.data.name });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/expenses");
    revalidatePath("/settings");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to add category.",
    };
  }
}

export async function toggleExpenseCategoryAction(
  id: string,
  nextActive: boolean
): Promise<ActionResult> {
  try {
    const { supabase } = await requireAuthenticatedClient();
    const { error } = await supabase
      .from("expense_categories")
      .update({ is_active: nextActive })
      .eq("id", id);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/expenses");
    revalidatePath("/settings");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update category.",
    };
  }
}
