import React from "react";
import { notFound } from "next/navigation";
import { getSupplierLedgerData } from "@/lib/queries/suppliers";
import { SupplierLedgerView } from "@/components/modules/suppliers/supplier-ledger-view";

export const dynamic = "force-dynamic";

export default async function SupplierDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const fromDate = sp.from ?? "";
  const toDate = sp.to ?? "";

  const data = await getSupplierLedgerData(id, fromDate, toDate);
  if (!data.supplier) {
    notFound();
  }

  return <SupplierLedgerView data={data} fromDate={fromDate} toDate={toDate} />;
}
