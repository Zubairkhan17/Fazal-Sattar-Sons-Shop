import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import type { BusinessSettings, Sale } from "@/types/database";

export async function getSales(): Promise<Sale[]> {
  if (!isSupabaseServerConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sales")
    .select("*, customers(name, customer_code, phone), sale_items(*, rice_markas(name))")
    .order("sale_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(400);

  if (error) throw new Error(error.message);
  return (data ?? []) as Sale[];
}

export interface SaleDetailData {
  sale: (Sale & {
    customers: {
      id: string;
      name: string;
      customer_code: string;
      phone: string | null;
      address: string | null;
      outstanding_balance: number;
    } | null;
  }) | null;
  settings: BusinessSettings | null;
}

export async function getSaleDetail(id: string): Promise<SaleDetailData> {
  if (!isSupabaseServerConfigured()) return { sale: null, settings: null };
  const supabase = await createClient();

  const [saleRes, settingsRes] = await Promise.all([
    supabase
      .from("sales")
      .select(
        "*, customers(id, name, customer_code, phone, address, outstanding_balance), sale_items(*, rice_markas(name))"
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.from("business_settings").select("*").limit(1).maybeSingle(),
  ]);

  if (saleRes.error) throw new Error(saleRes.error.message);

  return {
    sale: (saleRes.data as SaleDetailData["sale"]) ?? null,
    settings: (settingsRes.data as BusinessSettings | null) ?? null,
  };
}
