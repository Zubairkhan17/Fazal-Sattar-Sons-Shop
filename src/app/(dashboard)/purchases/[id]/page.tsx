import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getPurchaseById } from "@/lib/queries/purchases";
import { formatPKR } from "@/lib/money";
import { formatBagsWithKg } from "@/lib/units";
import { Button } from "@/components/ui/button";
import { PrintButton } from "@/components/shared/print-button";
import { StatusBadge } from "@/components/shared/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const dynamic = "force-dynamic";

export default async function PurchaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const purchase = await getPurchaseById(id);

  if (!purchase) {
    notFound();
  }

  return (
    <div className="space-y-4">
      <div className="no-print flex items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href="/purchases">
            <ArrowLeft className="h-4 w-4" />
            Back to Purchases
          </Link>
        </Button>
        <PrintButton label="Print Purchase Record" />
      </div>

      <div className="print-sheet mx-auto max-w-3xl rounded-xl border border-border bg-white p-8 shadow-xs space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Fazal Sattar &amp; Sons</h2>
            <p className="text-sm text-muted-foreground">Purchase Voucher</p>
          </div>
          <div className="text-right space-y-1">
            <p className="font-mono text-base font-bold">{purchase.purchase_number}</p>
            <p className="text-sm text-muted-foreground">Date: {purchase.purchase_date}</p>
            <div className="no-print">
              <StatusBadge status={purchase.payment_status} />
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase text-muted-foreground">Supplier</p>
            <p className="font-semibold text-slate-900">
              {purchase.suppliers?.name ?? "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              {purchase.suppliers?.supplier_code}
            </p>
          </div>
          {purchase.reference_number && (
            <div className="sm:text-right">
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                Supplier Reference / Bill #
              </p>
              <p className="font-mono">{purchase.reference_number}</p>
            </div>
          )}
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Rice Marka</TableHead>
              <TableHead className="text-right">Quantity (Boriyan / KG)</TableHead>
              <TableHead className="text-right">Rate / Bag</TableHead>
              <TableHead className="text-right">Line Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(purchase.purchase_items ?? []).map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">
                  {item.rice_markas?.name ?? "—"}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatBagsWithKg(item.bags)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatPKR(item.purchase_price_per_bag)}
                </TableCell>
                <TableCell className="text-right font-semibold tabular-nums">
                  {formatPKR(item.line_total)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <div className="ml-auto max-w-xs space-y-2 border-t border-border pt-4 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Total Purchase:</span>
            <span className="font-bold tabular-nums">{formatPKR(purchase.total_amount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Amount Paid:</span>
            <span className="font-semibold text-emerald-700 tabular-nums">
              {formatPKR(purchase.amount_paid)}
            </span>
          </div>
          <div className="flex justify-between border-t border-border pt-2">
            <span className="font-semibold">Remaining Payable:</span>
            <span className="font-bold text-amber-700 tabular-nums">
              {formatPKR(purchase.remaining_payable)}
            </span>
          </div>
        </div>

        {purchase.notes && (
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
            <span className="font-semibold">Notes:</span> {purchase.notes}
          </div>
        )}
      </div>
    </div>
  );
}
