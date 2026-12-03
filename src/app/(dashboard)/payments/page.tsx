import React from "react";
import { getCustomerPayments } from "@/lib/queries/khata";
import { getCustomers } from "@/lib/queries/customers";
import { PaymentsView } from "@/components/modules/payments/payments-view";

export const dynamic = "force-dynamic";

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ customerId?: string; new?: string }>;
}) {
  const params = await searchParams;
  const [payments, customers] = await Promise.all([
    getCustomerPayments(),
    getCustomers(),
  ]);

  return (
    <PaymentsView
      payments={payments}
      customers={customers}
      initialCustomerId={params.customerId}
      openOnLoad={params.new === "1"}
    />
  );
}
