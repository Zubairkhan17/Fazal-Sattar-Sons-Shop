import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import type { BusinessSettings, ExpenseCategory, RiceMarka } from "@/types/database";

export async function getSettingsPageData(): Promise<{
  settings: BusinessSettings | null;
  markas: RiceMarka[];
  categories: ExpenseCategory[];
}> {
  if (!isSupabaseServerConfigured()) {
    return { settings: null, markas: [], categories: [] };
  }
  const supabase = await createClient();

  const [setRes, markasRes, catsRes] = await Promise.all([
    supabase.from("business_settings").select("*").limit(1).maybeSingle(),
    supabase.from("rice_markas").select("*").order("name", { ascending: true }),
    supabase.from("expense_categories").select("*").order("name", { ascending: true }),
  ]);

  return {
    settings: (setRes.data as BusinessSettings | null) ?? null,
    markas: (markasRes.data ?? []) as RiceMarka[],
    categories: (catsRes.data ?? []) as ExpenseCategory[],
  };
}
