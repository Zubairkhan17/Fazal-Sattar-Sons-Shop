"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedClient } from "@/lib/supabase/auth-guard";
import { customerCreateSchema, customerUpdateSchema } from "@/lib/validations/master-data";
import type { ActionResult } from "@/actions/markas";

export async function createCustomerAction(
  input: unknown
): Promise<ActionResult<{ id: string; duplicateWarning?: string }>> {
  const parsed = customerCreateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid customer details.",
    };
  }

  try {
    const { supabase } = await requireAuthenticatedClient();
    const trimmedName = parsed.data.name.trim();
    const trimmedPhone = parsed.data.phone?.trim() || null;

    // Duplicate prevention check unless user explicitly confirmed creating a similar name
    if (!parsed.data.confirm_duplicate) {
      if (trimmedPhone) {
        const { data: phoneMatch } = await supabase
          .from("customers")
          .select("id, name, customer_code")
          .eq("phone", trimmedPhone)
          .limit(1);

        if (phoneMatch && phoneMatch.length > 0) {
          return {
            success: false,
            error: `A customer with phone "${trimmedPhone}" already exists (${phoneMatch[0].name} - ${phoneMatch[0].customer_code}). Tick "Allow similar/duplicate entry" if this is a separate account.`,
          };
        }
      }

      const { data: nameMatches } = await supabase
        .from("customers")
        .select("id, name, customer_code")
        .ilike("name", trimmedName)
        .limit(1);

      if (nameMatches && nameMatches.length > 0) {
        return {
          success: false,
          error: `A customer named "${nameMatches[0].name}" (${nameMatches[0].customer_code}) already exists. Tick "Allow similar/duplicate entry" to create another customer with this name.`,
        };
      }
    }

    const { data, error } = await supabase.rpc("create_customer_tx", {
      p_name: trimmedName,
      p_phone: trimmedPhone,
      p_address: parsed.data.address?.trim() || null,
      p_notes: parsed.data.notes?.trim() || null,
      p_customer_type: parsed.data.customer_type,
      p_opening_balance: parsed.data.opening_balance,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/customers");
    revalidatePath("/sales");
    revalidatePath("/khata");
    revalidatePath("/payments");
    revalidatePath("/");
    return { success: true, data: { id: data as string } };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create customer.",
    };
  }
}

export async function updateCustomerAction(input: unknown): Promise<ActionResult> {
  const parsed = customerUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid customer details.",
    };
  }

  try {
    const { supabase, user } = await requireAuthenticatedClient();
    const { error } = await supabase
      .from("customers")
      .update({
        name: parsed.data.name,
        phone: parsed.data.phone?.trim() || null,
        address: parsed.data.address?.trim() || null,
        notes: parsed.data.notes?.trim() || null,
        customer_type: parsed.data.customer_type,
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.id);

    if (error) {
      return { success: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: "UPDATE_CUSTOMER",
      entity_type: "customer",
      entity_id: parsed.data.id,
      new_data: {
        name: parsed.data.name,
        phone: parsed.data.phone?.trim() || null,
        customer_type: parsed.data.customer_type,
      },
    });

    revalidatePath("/customers");
    revalidatePath(`/customers/${parsed.data.id}`);
    revalidatePath("/khata");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update customer.",
    };
  }
}
