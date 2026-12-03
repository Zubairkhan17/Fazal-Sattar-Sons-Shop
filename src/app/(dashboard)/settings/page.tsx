import React from "react";
import { getSettingsPageData } from "@/lib/queries/settings";
import { SettingsView } from "@/components/modules/settings/settings-view";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { settings, markas, categories } = await getSettingsPageData();
  return <SettingsView settings={settings} markas={markas} categories={categories} />;
}
