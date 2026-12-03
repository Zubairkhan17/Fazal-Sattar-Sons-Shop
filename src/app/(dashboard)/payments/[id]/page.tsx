import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCustomerPaymentById } from "@/lib/queries/khata";
import { formatPKR } from "@/lib/money";
import { Button } from "@/components/ui/button";
import { PrintButton } from "@/components/shared/print-button";
import { StatusBadge } from "@/components/shared/status-badge";
import { ReversePaymentButton } from "@/components/modules/payments/reverse-payment-button";

export const dynamic = "force-dynamic";

export default async function PaymentReceiptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { payment, settings } = await getCustomerPaymentById(id);

  if (!payment) {
    notFound();
  }

  const businessName = settings?.business_name ?? "Fazal Sattar & Sons";
  const remainingBalance = Number(payment.customers?.outstanding_balance ?? 0);

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href="/payments">
            <ArrowLeft className="h-4 w-4" />
            Back to Payments
          </Link>
        </Button>

        <div className="flex items-center gap-2">
          {payment.status === "completed" && !payment.is_initial_sale_payment && (
            <ReversePaymentButton
              paymentId={payment.id}
              receiptNumber={payment.receipt_number}
            />
          )}
          <PrintButton label="Print Receipt" />
        </div>
      </div>

      {payment.status === "reversed" && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <strong>REVERSED PAYMENT:</strong> {payment.reversal_reason}
        </div>
      )}

      <div className="print-sheet mx-auto max-w-xl rounded-xl border border-border bg-white p-8 shadow-xs space-y-6">
        <div className="flex items-start justify-between border-b border-border pb-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{businessName}</h2>
            <p className="text-xs text-muted-foreground">Payment Receipt</p>
          </div>
          <div className="text-right space-y-1">
            <p className="font-mono text-base font-bold">{payment.receipt_number}</p>
            <p className="text-xs text-muted-foreground">Date: {payment.payment_date}</p>
            <div className="no-print">
              <StatusBadge status={payment.status} />
            </div>
          </div>
        </div>

        <div className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Received From:</span>
            <span className="font-semibold text-slate-900">
              {payment.customers?.name ?? "—"} ({payment.customers?.customer_code})
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Payment Method:</span>
            <span className="capitalize">{payment.payment_method}</span>
          </div>
          {payment.reference_number && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">Reference #:</span>
              <span className="font-mono">{payment.reference_number}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-border pt-3 text-base">
            <span className="font-semibold">Amount Received:</span>
            <span className="font-bold text-emerald-700 tabular-nums">
              {formatPKR(payment.amount)}
            </span>
          </div>
          <div className="flex justify-between border-t border-border pt-3">
            <span className="text-muted-foreground">Current Remaining Balance:</span>
            <span className="font-bold text-red-700 tabular-nums">
              {formatPKR(remainingBalance)}
            </span>
          </div>
        </div>

        {payment.notes && (
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
            <span className="font-semibold">Notes:</span> {payment.notes}
          </div>
        )}

        <div className="border-t border-dashed border-border pt-4 text-center text-xs text-muted-foreground">
          Authorized Receipt — {businessName}
        </div>
      </div>
    </div>
  );
}
