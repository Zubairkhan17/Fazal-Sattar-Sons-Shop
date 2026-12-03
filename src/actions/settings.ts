"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedClient } from "@/lib/supabase/auth-guard";
import { businessSettingsSchema } from "@/lib/validations/expenses";
import type { ActionResult } from "@/actions/markas";

export async function updateBusinessSettingsAction(
  input: unknown
): Promise<ActionResult> {
  const parsed = businessSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid business settings.",
    };
  }

  try {
    const { supabase, user } = await requireAuthenticatedClient();
    const { data: existing } = await supabase
      .from("business_settings")
      .select("id")
      .limit(1)
      .maybeSingle();

    const payload = {
      business_name: parsed.data.business_name,
      tagline: parsed.data.tagline || null,
      phone: parsed.data.phone || null,
      address: parsed.data.address || null,
      default_low_stock_threshold: parsed.data.default_low_stock_threshold,
      updated_at: new Date().toISOString(),
    };

    const { error } = existing
      ? await supabase
          .from("business_settings")
          .update(payload)
          .eq("id", existing.id)
      : await supabase.from("business_settings").insert(payload);

    if (error) {
      return { success: false, error: error.message };
    }

    await supabase.from("audit_logs").insert({
      actor_id: user.id,
      action: "UPDATE_BUSINESS_SETTINGS",
      entity_type: "business_settings",
      new_data: payload,
    });

    revalidatePath("/settings");
    revalidatePath("/sales");
    revalidatePath("/khata");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update settings.",
    };
  }
}
