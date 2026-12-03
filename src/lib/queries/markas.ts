import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import type { InventoryMovement, RiceMarka } from "@/types/database";

export async function getMarkas(options: { activeOnly?: boolean } = {}): Promise<RiceMarka[]> {
  if (!isSupabaseServerConfigured()) return [];
  const supabase = await createClient();
  let query = supabase.from("rice_markas").select("*").order("name", { ascending: true });
  if (options.activeOnly) {
    query = query.eq("is_active", true);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as RiceMarka[];
}

export interface MarkaDetailData {
  marka: RiceMarka | null;
  purchases: Array<{
    id: string;
    bags: number;
    purchase_price_per_bag: number;
    line_total: number;
    purchases: {
      id: string;
      purchase_number: string;
      purchase_date: string;
      status: string;
      suppliers: { name: string } | null;
    } | null;
  }>;
  sales: Array<{
    id: string;
    bags: number;
    price_per_bag: number;
    line_total: number;
    cost_of_goods_sold: number;
    sales: {
      id: string;
      invoice_number: string;
      sale_date: string;
      status: string;
      customers: { name: string } | null;
    } | null;
  }>;
  movements: InventoryMovement[];
}

export async function getMarkaDetail(markaId: string): Promise<MarkaDetailData> {
  if (!isSupabaseServerConfigured()) {
    return { marka: null, purchases: [], sales: [], movements: [] };
  }
  const supabase = await createClient();

  const [markaRes, purchasesRes, salesRes, movementsRes] = await Promise.all([
    supabase.from("rice_markas").select("*").eq("id", markaId).maybeSingle(),
    supabase
      .from("purchase_items")
      .select(
        "id, bags, purchase_price_per_bag, line_total, purchases(id, purchase_number, purchase_date, status, suppliers(name))"
      )
      .eq("marka_id", markaId)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("sale_items")
      .select(
        "id, bags, price_per_bag, line_total, cost_of_goods_sold, sales(id, invoice_number, sale_date, status, customers(name))"
      )
      .eq("marka_id", markaId)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("inventory_movements")
      .select("*")
      .eq("marka_id", markaId)
      .order("movement_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  if (markaRes.error) throw new Error(markaRes.error.message);

  return {
    marka: (markaRes.data as RiceMarka | null) ?? null,
    purchases: (purchasesRes.data ?? []) as unknown as MarkaDetailData["purchases"],
    sales: (salesRes.data ?? []) as unknown as MarkaDetailData["sales"],
    movements: (movementsRes.data ?? []) as InventoryMovement[],
  };
}
