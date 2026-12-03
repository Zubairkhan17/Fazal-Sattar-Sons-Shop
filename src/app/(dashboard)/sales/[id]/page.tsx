import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getSaleDetail } from "@/lib/queries/sales";
import { formatPKR } from "@/lib/money";
import { formatBagsWithKg } from "@/lib/units";
import { Button } from "@/components/ui/button";
import { PrintButton } from "@/components/shared/print-button";
import { StatusBadge } from "@/components/shared/status-badge";
import { VoidSaleButton } from "@/components/modules/sales/void-sale-button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const dynamic = "force-dynamic";

export default async function SaleInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { sale, settings } = await getSaleDetail(id);

  if (!sale) {
    notFound();
  }

  const businessName = settings?.business_name ?? "Fazal Sattar & Sons";
  const tagline = settings?.tagline ?? "Wholesale & Retail Rice Merchants";

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href="/sales">
            <ArrowLeft className="h-4 w-4" />
            Back to Sales
          </Link>
        </Button>

        <div className="flex items-center gap-2">
          {sale.status !== "voided" && (
            <VoidSaleButton saleId={sale.id} invoiceNumber={sale.invoice_number} />
          )}
          <PrintButton label="Print Invoice" />
        </div>
      </div>

      {sale.status === "voided" && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <strong>VOIDED INVOICE:</strong> {sale.void_reason}
        </div>
      )}

      <div className="print-sheet mx-auto max-w-3xl rounded-xl border border-border bg-white p-8 shadow-xs space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">{businessName}</h2>
            <p className="text-sm text-muted-foreground">{tagline}</p>
            {settings?.phone && (
              <p className="text-xs text-muted-foreground">Tel: {settings.phone}</p>
            )}
            {settings?.address && (
              <p className="text-xs text-muted-foreground">{settings.address}</p>
            )}
          </div>
          <div className="text-right space-y-1">
            <p className="text-xs font-semibold uppercase text-muted-foreground">
              Sales Invoice
            </p>
            <p className="font-mono text-lg font-bold text-slate-900">
              {sale.invoice_number}
            </p>
            <p className="text-sm text-muted-foreground">Date: {sale.sale_date}</p>
            <div className="no-print">
              <StatusBadge
                status={sale.status === "voided" ? "voided" : sale.payment_status}
              />
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase text-muted-foreground">
              Bill To Customer
            </p>
            <p className="font-semibold text-slate-900">{sale.customers?.name ?? "—"}</p>
            <p className="text-xs text-muted-foreground">
              {sale.customers?.customer_code}
              {sale.customers?.phone ? ` • ${sale.customers.phone}` : ""}
            </p>
            {sale.customers?.address && (
              <p className="text-xs text-muted-foreground">{sale.customers.address}</p>
            )}
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-semibold uppercase text-muted-foreground">
              Sale Category
            </p>
            <p className="font-medium capitalize">{sale.sale_type}</p>
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Rice Marka</TableHead>
              <TableHead className="text-right">Quantity (1 Bori = 20 KG)</TableHead>
              <TableHead className="text-right">Price / Bag</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(sale.sale_items ?? []).map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-medium">
                  {item.rice_markas?.name ?? "—"}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatBagsWithKg(item.bags)}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatPKR(item.price_per_bag)}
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
            <span className="text-muted-foreground">Total Amount:</span>
            <span className="font-bold tabular-nums">{formatPKR(sale.total_amount)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Amount Received:</span>
            <span className="font-semibold text-emerald-700 tabular-nums">
              {formatPKR(sale.amount_received)}
            </span>
          </div>
          <div className="flex justify-between border-t border-border pt-2">
            <span className="font-semibold">Invoice Balance Due:</span>
            <span className="font-bold text-red-700 tabular-nums">
              {formatPKR(sale.remaining_balance)}
            </span>
          </div>
          {sale.customers && (
            <div className="flex justify-between text-xs text-muted-foreground pt-1">
              <span>Customer Total Outstanding:</span>
              <span className="font-semibold tabular-nums">
                {formatPKR(sale.customers.outstanding_balance)}
              </span>
            </div>
          )}
        </div>

        {sale.notes && (
          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
            <span className="font-semibold">Notes:</span> {sale.notes}
          </div>
        )}

        <div className="border-t border-dashed border-border pt-4 text-center text-xs text-muted-foreground">
          Thank you for your business with {businessName}.
        </div>
      </div>
    </div>
  );
}
