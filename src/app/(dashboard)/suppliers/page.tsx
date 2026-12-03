import React from "react";
import { getSuppliers } from "@/lib/queries/suppliers";
import { SuppliersView } from "@/components/modules/suppliers/suppliers-view";

export const dynamic = "force-dynamic";

export default async function SuppliersPage() {
  const suppliers = await getSuppliers();
  return <SuppliersView suppliers={suppliers} />;
}
