import React from "react";
import { Badge } from "@/components/ui/badge";

const STATUS_CONFIG: Record<
  string,
  { label: string; variant: "success" | "warning" | "destructive" | "secondary" | "outline" }
> = {
  paid: { label: "Paid", variant: "success" },
  partially_paid: { label: "Partial", variant: "warning" },
  unpaid: { label: "Unpaid", variant: "destructive" },
  completed: { label: "Completed", variant: "success" },
  active: { label: "Active", variant: "success" },
  voided: { label: "Voided", variant: "secondary" },
  reversed: { label: "Reversed", variant: "secondary" },
  disabled: { label: "Disabled", variant: "outline" },
};

export function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? {
    label: status,
    variant: "outline" as const,
  };
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}
