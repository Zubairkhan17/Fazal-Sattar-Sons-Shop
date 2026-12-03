import React from "react";
import { getReportsData, type ReportPreset } from "@/lib/queries/reports";
import { ReportsView } from "@/components/modules/reports/reports-view";

export const dynamic = "force-dynamic";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    preset?: string;
    date?: string;
    from?: string;
    to?: string;
  }>;
}) {
  const params = await searchParams;
  const preset: ReportPreset =
    params.preset === "daily" ||
    params.preset === "weekly" ||
    params.preset === "monthly" ||
    params.preset === "custom"
      ? params.preset
      : "weekly";

  const data = await getReportsData({
    preset,
    date: params.date,
    from: params.from,
    to: params.to,
  });

  return <ReportsView data={data} />;
}
