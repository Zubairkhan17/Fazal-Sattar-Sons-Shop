"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedClient } from "@/lib/supabase/auth-guard";
import { markaCreateSchema, markaUpdateSchema } from "@/lib/validations/master-data";

export interface ActionResult<T = unknown> {
  success: boolean;
  error?: string;
  data?: T;
}

export async function createMarkaAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const parsed = markaCreateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid Marka details." };
  }

  try {
    const { supabase } = await requireAuthenticatedClient();
    const { data, error } = await supabase.rpc("create_marka_tx", {
      p_name: parsed.data.name,
      p_description: parsed.data.description || null,
      p_opening_stock_bags: parsed.data.opening_stock_bags,
      p_opening_cost_per_bag: parsed.data.opening_cost_per_bag,
      p_low_stock_threshold: parsed.data.low_stock_threshold,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/inventory");
    revalidatePath("/settings");
    revalidatePath("/sales");
    revalidatePath("/purchases");
    revalidatePath("/");
    return { success: true, data: { id: data as string } };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create Marka.",
    };
  }
}

export async function updateMarkaAction(input: unknown): Promise<ActionResult> {
  const parsed = markaUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid Marka details." };
  }

  try {
    const { supabase, user } = await requireAuthenticatedClient();
    const { error } = await supabase
      .from("rice_markas")
      .update({
        name: parsed.data.name,
        description: parsed.data.description || null,
        low_stock_threshold: parsed.data.low_stock_threshold,
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.id);

    if (error) {
      return { success: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: "UPDATE_MARKA",
      entity_type: "rice_marka",
      entity_id: parsed.data.id,
      new_data: {
        name: parsed.data.name,
        low_stock_threshold: parsed.data.low_stock_threshold,
      },
    });

    revalidatePath("/inventory");
    revalidatePath(`/inventory/${parsed.data.id}`);
    revalidatePath("/settings");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update Marka.",
    };
  }
}

export async function toggleMarkaActiveAction(
  id: string,
  nextActive: boolean
): Promise<ActionResult> {
  try {
    const { supabase, user } = await requireAuthenticatedClient();
    const { error } = await supabase
      .from("rice_markas")
      .update({
        is_active: nextActive,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) {
      return { success: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: nextActive ? "ENABLE_MARKA" : "DISABLE_MARKA",
      entity_type: "rice_marka",
      entity_id: id,
      new_data: { is_active: nextActive },
    });

    revalidatePath("/inventory");
    revalidatePath("/settings");
    revalidatePath("/sales");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to change Marka status.",
    };
  }
}
