import React from "react";
import { getCustomers } from "@/lib/queries/customers";
import { CustomersView } from "@/components/modules/customers/customers-view";

export const dynamic = "force-dynamic";

export default async function CustomersPage() {
  const customers = await getCustomers();
  return <CustomersView customers={customers} />;
}
