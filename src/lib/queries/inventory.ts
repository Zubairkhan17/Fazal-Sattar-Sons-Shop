import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import type { InventoryMovement, RiceMarka } from "@/types/database";

export interface MarkaStockBreakdown {
  marka: RiceMarka;
  purchasedBags: number;
  soldBags: number;
  adjustedNetBags: number;
}

export interface InventoryOverviewData {
  markas: RiceMarka[];
  breakdowns: MarkaStockBreakdown[];
  movements: InventoryMovement[];
}

export async function getInventoryOverview(): Promise<InventoryOverviewData> {
  if (!isSupabaseServerConfigured()) {
    return { markas: [], breakdowns: [], movements: [] };
  }
  const supabase = await createClient();

  const [markasRes, movementStatsRes, recentMovementsRes] = await Promise.all([
    supabase.from("rice_markas").select("*").order("name", { ascending: true }),
    supabase.from("inventory_movements").select("marka_id, movement_type, bags_delta"),
    supabase
      .from("inventory_movements")
      .select("*, rice_markas(name)")
      .order("movement_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  if (markasRes.error) throw new Error(markasRes.error.message);
  if (movementStatsRes.error) throw new Error(movementStatsRes.error.message);
  if (recentMovementsRes.error) throw new Error(recentMovementsRes.error.message);

  const markas = (markasRes.data ?? []) as RiceMarka[];
  const movements = (recentMovementsRes.data ?? []) as InventoryMovement[];

  const statsMap = new Map<
    string,
    { purchasedBags: number; soldBags: number; adjustedNetBags: number }
  >();

  for (const m of movementStatsRes.data ?? []) {
    const entry = statsMap.get(m.marka_id) ?? {
      purchasedBags: 0,
      soldBags: 0,
      adjustedNetBags: 0,
    };
    if (m.movement_type === "purchase") {
      entry.purchasedBags += Number(m.bags_delta);
    } else if (m.movement_type === "sale") {
      entry.soldBags += Math.abs(Number(m.bags_delta));
    } else if (m.movement_type === "sale_void_in") {
      entry.soldBags = Math.max(0, entry.soldBags - Number(m.bags_delta));
    } else if (
      m.movement_type === "adjustment_in" ||
      m.movement_type === "adjustment_out"
    ) {
      entry.adjustedNetBags += Number(m.bags_delta);
    }
    statsMap.set(m.marka_id, entry);
  }

  const breakdowns: MarkaStockBreakdown[] = markas.map((marka) => {
    const s = statsMap.get(marka.id) ?? {
      purchasedBags: 0,
      soldBags: 0,
      adjustedNetBags: 0,
    };
    return {
      marka,
      purchasedBags: s.purchasedBags,
      soldBags: s.soldBags,
      adjustedNetBags: s.adjustedNetBags,
    };
  });

  return { markas, breakdowns, movements };
}
