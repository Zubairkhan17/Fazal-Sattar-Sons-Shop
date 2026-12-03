import React from "react";
import { getDashboardData } from "@/lib/queries/dashboard";
import { DashboardView } from "@/components/modules/dashboard/dashboard-view";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const params = await searchParams;
  const data = await getDashboardData(params.date);

  return <DashboardView data={data} />;
}
