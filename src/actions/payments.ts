"use server";

import { revalidatePath } from "next/cache";
import { requireAuthenticatedClient } from "@/lib/supabase/auth-guard";
import {
  customerPaymentCreateSchema,
  supplierPaymentCreateSchema,
} from "@/lib/validations/payments";
import type { ActionResult } from "@/actions/markas";

export async function recordCustomerPaymentAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const parsed = customerPaymentCreateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid payment details.",
    };
  }

  try {
    const { supabase } = await requireAuthenticatedClient();
    const { data, error } = await supabase.rpc("record_customer_payment_tx", {
      p_customer_id: parsed.data.customer_id,
      p_payment_date: parsed.data.payment_date,
      p_amount: parsed.data.amount,
      p_payment_method: parsed.data.payment_method,
      p_reference_number: parsed.data.reference_number || null,
      p_notes: parsed.data.notes || null,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/payments");
    revalidatePath("/khata");
    revalidatePath("/customers");
    revalidatePath(`/customers/${parsed.data.customer_id}`);
    revalidatePath("/reports");
    revalidatePath("/");
    return { success: true, data: { id: data as string } };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to record customer payment.",
    };
  }
}

export async function reverseCustomerPaymentAction(
  paymentId: string,
  reason: string
): Promise<ActionResult> {
  if (!reason.trim()) {
    return { success: false, error: "Reversal reason is required." };
  }

  try {
    const { supabase } = await requireAuthenticatedClient();
    const { error } = await supabase.rpc("reverse_customer_payment_tx", {
      p_payment_id: paymentId,
      p_reason: reason.trim(),
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/payments");
    revalidatePath(`/payments/${paymentId}`);
    revalidatePath("/khata");
    revalidatePath("/customers");
    revalidatePath("/reports");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to reverse payment.",
    };
  }
}

export async function recordSupplierPaymentAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const parsed = supplierPaymentCreateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid supplier payment details.",
    };
  }

  try {
    const { supabase } = await requireAuthenticatedClient();
    const { data, error } = await supabase.rpc("record_supplier_payment_tx", {
      p_supplier_id: parsed.data.supplier_id,
      p_payment_date: parsed.data.payment_date,
      p_amount: parsed.data.amount,
      p_payment_method: parsed.data.payment_method,
      p_reference_number: parsed.data.reference_number || null,
      p_notes: parsed.data.notes || null,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/suppliers");
    revalidatePath(`/suppliers/${parsed.data.supplier_id}`);
    revalidatePath("/reports");
    revalidatePath("/");
    return { success: true, data: { id: data as string } };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to record supplier payment.",
    };
  }
}

export async function reverseSupplierPaymentAction(
  paymentId: string,
  reason: string
): Promise<ActionResult> {
  if (!reason.trim()) {
    return { success: false, error: "Reversal reason is required." };
  }

  try {
    const { supabase } = await requireAuthenticatedClient();
    const { error } = await supabase.rpc("reverse_supplier_payment_tx", {
      p_payment_id: paymentId,
      p_reason: reason.trim(),
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/suppliers");
    revalidatePath("/reports");
    revalidatePath("/");
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to reverse supplier payment.",
    };
  }
}
