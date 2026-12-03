import React from "react";
import { AppShell } from "@/components/layout/app-shell";
import { getAuthContext } from "@/lib/supabase/auth-guard";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const auth = await getAuthContext({ redirectIfUnauthenticated: true });

  return (
    <AppShell userEmail={auth.userEmail}>
      {children}
    </AppShell>
  );
}
