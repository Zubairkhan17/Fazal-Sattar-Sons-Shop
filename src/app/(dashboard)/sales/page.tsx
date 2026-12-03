import React from "react";
import { getSales } from "@/lib/queries/sales";
import { getCustomers } from "@/lib/queries/customers";
import { getMarkas } from "@/lib/queries/markas";
import { SalesView } from "@/components/modules/sales/sales-view";

export const dynamic = "force-dynamic";

export default async function SalesPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const params = await searchParams;
  const [sales, customers, markas] = await Promise.all([
    getSales(),
    getCustomers(),
    getMarkas({ activeOnly: true }),
  ]);

  return (
    <SalesView
      sales={sales}
      customers={customers}
      markas={markas}
      openOnLoad={params.new === "1"}
    />
  );
}
