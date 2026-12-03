"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedClient } from "@/lib/supabase/auth-guard";
import { purchaseCreateSchema } from "@/lib/validations/purchases";
import type { ActionResult } from "@/actions/markas";

export async function recordPurchaseAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const parsed = purchaseCreateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid purchase details.",
    };
  }

  try {
    const { supabase } = await requireAuthenticatedClient();
    const { data, error } = await supabase.rpc("record_purchase_tx", {
      p_purchase_date: parsed.data.purchase_date,
      p_supplier_id: parsed.data.supplier_id,
      p_marka_id: parsed.data.marka_id,
      p_bags: parsed.data.bags,
      p_purchase_price_per_bag: parsed.data.purchase_price_per_bag,
      p_amount_paid: parsed.data.amount_paid,
      p_payment_method: parsed.data.payment_method,
      p_reference_number: parsed.data.reference_number || null,
      p_notes: parsed.data.notes || null,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/purchases");
    revalidatePath("/suppliers");
    revalidatePath(`/suppliers/${parsed.data.supplier_id}`);
    revalidatePath("/inventory");
    revalidatePath(`/inventory/${parsed.data.marka_id}`);
    revalidatePath("/reports");
    revalidatePath("/");
    return { success: true, data: { id: data as string } };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to record purchase.",
    };
  }
}
