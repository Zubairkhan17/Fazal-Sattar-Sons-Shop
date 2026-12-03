import React from "react";
import { getInventoryOverview } from "@/lib/queries/inventory";
import { InventoryView } from "@/components/modules/inventory/inventory-view";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const data = await getInventoryOverview();
  return <InventoryView data={data} />;
}
