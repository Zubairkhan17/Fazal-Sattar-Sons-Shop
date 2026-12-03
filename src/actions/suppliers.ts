"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedClient } from "@/lib/supabase/auth-guard";
import { supplierCreateSchema, supplierUpdateSchema } from "@/lib/validations/purchases";
import type { ActionResult } from "@/actions/markas";

export async function createSupplierAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const parsed = supplierCreateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid supplier details.",
    };
  }

  try {
    const { supabase, user } = await requireAuthenticatedClient();
    const opening = Math.round(parsed.data.opening_payable * 100) / 100;

    const { data, error } = await supabase
      .from("suppliers")
      .insert({
        name: parsed.data.name,
        phone: parsed.data.phone?.trim() || null,
        address: parsed.data.address?.trim() || null,
        business_info: parsed.data.business_info?.trim() || null,
        notes: parsed.data.notes?.trim() || null,
        opening_payable: opening,
        outstanding_payable: opening,
      })
      .select("id")
      .single();

    if (error) {
      return { success: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: "CREATE_SUPPLIER",
      entity_type: "supplier",
      entity_id: data.id,
      new_data: { name: parsed.data.name, opening_payable: opening },
    });

    revalidatePath("/suppliers");
    revalidatePath("/purchases");
    revalidatePath("/");
    return { success: true, data: { id: data.id } };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create supplier.",
    };
  }
}

export async function updateSupplierAction(input: unknown): Promise<ActionResult> {
  const parsed = supplierUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid supplier details.",
    };
  }

  try {
    const { supabase, user } = await requireAuthenticatedClient();
    const { error } = await supabase
      .from("suppliers")
      .update({
        name: parsed.data.name,
        phone: parsed.data.phone?.trim() || null,
        address: parsed.data.address?.trim() || null,
        business_info: parsed.data.business_info?.trim() || null,
        notes: parsed.data.notes?.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.id);

    if (error) {
      return { success: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: "UPDATE_SUPPLIER",
      entity_type: "supplier",
      entity_id: parsed.data.id,
      new_data: { name: parsed.data.name },
    });

    revalidatePath("/suppliers");
    revalidatePath(`/suppliers/${parsed.data.id}`);
    revalidatePath("/purchases");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update supplier.",
    };
  }
}
