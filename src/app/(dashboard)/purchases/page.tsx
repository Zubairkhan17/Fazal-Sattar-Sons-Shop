import React from "react";
import { getPurchases } from "@/lib/queries/purchases";
import { getSuppliers } from "@/lib/queries/suppliers";
import { getMarkas } from "@/lib/queries/markas";
import { PurchasesView } from "@/components/modules/purchases/purchases-view";

export const dynamic = "force-dynamic";

export default async function PurchasesPage() {
  const [purchases, suppliers, markas] = await Promise.all([
    getPurchases(),
    getSuppliers(),
    getMarkas({ activeOnly: true }),
  ]);

  return <PurchasesView purchases={purchases} suppliers={suppliers} markas={markas} />;
}
