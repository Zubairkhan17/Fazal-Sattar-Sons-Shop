import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getSupplierPaymentById } from "@/lib/queries/suppliers";
import { formatPKR } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { PrintButton } from "@/components/shared/print-button";
import { StatusBadge } from "@/components/shared/status-badge";

export const dynamic = "force-dynamic";

export default async function SupplierPaymentReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { payment, settings } = await getSupplierPaymentById(id);

  if (!payment) {
    notFound();
  }

  const businessName = settings?.business_name ?? "Fazal Sattar & Sons";

  return (
    <div className="space-y-4">
      <div className="no-print flex items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href={`/suppliers/${payment.supplier_id}`}>
            <ArrowLeft className="h-4 w-4" />
            Back to Supplier Ledger
          </Link>
        </Button>
        <PrintButton label="Print Voucher" />
      </div>

      <div className="print-sheet mx-auto max-w-xl rounded-xl border border-border bg-white p-8 shadow-xs space-y-6">
        <div className="flex items-start justify-between border-b border-border pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{businessName}</h2>
            <p className="text-xs text-muted-foreground">Supplier Payment Voucher</p>
          </div>
          <div className="text-right space-y-1">
            <p className="font-mono text-base font-bold">{payment.payment_number}</p>
            <p className="text-xs text-muted-foreground">Date: {payment.payment_date}</p>
            <div className="no-print">
              <StatusBadge status={payment.status} />
            </div>
          </div>
        </div>

        <div className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Paid To Supplier:</span>
            <span className="font-semibold">
              {payment.suppliers?.name ?? "—"} ({payment.suppliers?.supplier_code})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Method:</span>
            <span className="capitalize">{payment.payment_method}</span>
          </div>
          {payment.reference_number && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Reference #:</span>
              <span className="font-mono">{payment.reference_number}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-border pt-3 text-base">
            <span className="font-semibold">Amount Paid:</span>
            <span className="font-bold text-emerald-700 tabular-nums">
              {formatPKR(payment.amount)}
            </span>
          </div>
        </div>

        {payment.notes && (
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
            <span className="font-semibold">Notes:</span> {payment.notes}
          </div>
        )}
      </div>
    </div>
  );
}
