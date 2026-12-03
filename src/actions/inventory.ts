"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedClient } from "@/lib/supabase/auth-guard";
import { stockAdjustmentSchema } from "@/lib/validations/inventory";
import type { ActionResult } from "@/actions/markas";

export async function recordStockAdjustmentAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const parsed = stockAdjustmentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid stock adjustment details.",
    };
  }

  try {
    const { supabase } = await requireAuthenticatedClient();
    const { data, error } = await supabase.rpc("record_stock_adjustment_tx", {
      p_marka_id: parsed.data.marka_id,
      p_adjustment_date: parsed.data.adjustment_date,
      p_direction: parsed.data.direction,
      p_bags: parsed.data.bags,
      p_unit_cost: parsed.data.unit_cost ?? null,
      p_reason: parsed.data.reason,
      p_notes: parsed.data.notes || null,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/inventory");
    revalidatePath(`/inventory/${parsed.data.marka_id}`);
    revalidatePath("/reports");
    revalidatePath("/");
    return { success: true, data: { id: data as string } };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to record stock adjustment.",
    };
  }
}
