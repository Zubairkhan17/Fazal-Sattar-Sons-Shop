"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedClient } from "@/lib/supabase/auth-guard";
import { saleCreateSchema } from "@/lib/validations/sales";
import type { ActionResult } from "@/actions/markas";

export async function recordSaleAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const parsed = saleCreateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid sale details.",
    };
  }

  try {
    const { supabase } = await requireAuthenticatedClient();
    const { data, error } = await supabase.rpc("record_sale_tx", {
      p_sale_date: parsed.data.sale_date,
      p_customer_id: parsed.data.customer_id,
      p_marka_id: parsed.data.marka_id,
      p_bags: parsed.data.bags,
      p_price_per_bag: parsed.data.price_per_bag,
      p_amount_received: parsed.data.amount_received,
      p_sale_type: parsed.data.sale_type,
      p_payment_method: parsed.data.payment_method,
      p_notes: parsed.data.notes || null,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/sales");
    revalidatePath("/customers");
    revalidatePath(`/customers/${parsed.data.customer_id}`);
    revalidatePath("/khata");
    revalidatePath("/payments");
    revalidatePath("/inventory");
    revalidatePath(`/inventory/${parsed.data.marka_id}`);
    revalidatePath("/reports");
    revalidatePath("/");
    return { success: true, data: { id: data as string } };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to record sale.",
    };
  }
}

export async function voidSaleAction(
  saleId: string,
  reason: string
): Promise<ActionResult> {
  if (!reason.trim()) {
    return { success: false, error: "A void reason is required." };
  }
  try {
    const { supabase } = await requireAuthenticatedClient();
    const { error } = await supabase.rpc("void_sale_tx", {
      p_sale_id: saleId,
      p_reason: reason.trim(),
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/sales");
    revalidatePath(`/sales/${saleId}`);
    revalidatePath("/customers");
    revalidatePath("/khata");
    revalidatePath("/payments");
    revalidatePath("/inventory");
    revalidatePath("/reports");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to void sale.",
    };
  }
}
