import React from "react";
import { getCustomers } from "@/lib/queries/customers";
import { getCustomerLedgerData } from "@/lib/queries/khata";
import { CustomerKhataView } from "@/components/modules/khata/customer-khata-view";

export const dynamic = "force-dynamic";

export default async function KhataPage({
  searchParams,
}: {
  searchParams: Promise<{ customerId?: string; from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const customers = await getCustomers();
  const selectedCustomerId = params.customerId || customers[0]?.id || "";
  const fromDate = params.from ?? "";
  const toDate = params.to ?? "";

  const khataData = await getCustomerLedgerData(
    selectedCustomerId,
    fromDate,
    toDate
  );

  return (
    <CustomerKhataView
      customers={customers}
      selectedCustomerId={selectedCustomerId}
      fromDate={fromDate}
      toDate={toDate}
      khataData={khataData}
    />
  );
}
