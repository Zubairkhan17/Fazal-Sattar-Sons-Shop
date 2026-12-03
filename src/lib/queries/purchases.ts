import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import type { Purchase } from "@/types/database";

export async function getPurchases(): Promise<Purchase[]> {
  if (!isSupabaseServerConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("purchases")
    .select("*, suppliers(name, supplier_code), purchase_items(*, rice_markas(name))")
    .order("purchase_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(300);

  if (error) throw new Error(error.message);
  return (data ?? []) as Purchase[];
}

export async function getPurchaseById(id: string): Promise<Purchase | null> {
  if (!isSupabaseServerConfigured()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("purchases")
    .select("*, suppliers(name, supplier_code), purchase_items(*, rice_markas(name))")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as Purchase | null) ?? null;
}
