"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { ArrowLeft, Download, Plus, Printer, RotateCcw, Wallet } from "lucide-react";
import { toast } from "sonner";
import type { SupplierLedgerData } from "@/lib/queries/suppliers";
import type { PaymentMethod } from "@/types/database";
import {
  recordSupplierPaymentAction,
  reverseSupplierPaymentAction,
} from "@/actions/payments";
import { formatPKR } from "@/lib/money";
import { downloadCsv } from "@/lib/csv";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/shared/status-badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function SupplierLedgerView({
  data,
  fromDate,
  toDate,
}: {
  data: SupplierLedgerData;
  fromDate: string;
  toDate: string;
}) {
  const router = useRouter();
  const [from, setFrom] = useState(fromDate);
  const [to, setTo] = useState(toDate);

  const [payOpen, setPayOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [payDate, setPayDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [refNum, setRefNum] = useState("");
  const [notes, setNotes] = useState("");

  const [reverseTarget, setReverseTarget] = useState<{
    id: string;
    number: string;
  } | null>(null);

  const supplier = data.supplier;
  if (!supplier) return null;

  const maxPayable = Number(supplier.outstanding_payable);
  const exceedsPayable = Number(amount) > maxPayable;

  const applyDateFilter = (nextFrom: string, nextTo: string) => {
    const params = new URLSearchParams();
    if (nextFrom) params.set("from", nextFrom);
    if (nextTo) params.set("to", nextTo);
    const qs = params.toString();
    router.push(`/suppliers/${supplier.id}${qs ? `?${qs}` : ""}`);
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await recordSupplierPaymentAction({
        supplier_id: supplier.id,
        payment_date: payDate,
        amount: Number(amount),
        payment_method: method,
        reference_number: refNum,
        notes,
      });

      if (!res.success) {
        toast.error(res.error ?? "Failed to record supplier payment.");
        return;
      }

      toast.success("Supplier payment recorded.");
      setPayOpen(false);
      setAmount("");
      setRefNum("");
      setNotes("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleReverse = async (reason: string) => {
    if (!reverseTarget) return;
    setSubmitting(true);
    try {
      const res = await reverseSupplierPaymentAction(reverseTarget.id, reason);
      if (!res.success) {
        toast.error(res.error ?? "Failed to reverse payment.");
        return;
      }
      toast.success(`Payment ${reverseTarget.number} reversed.`);
      setReverseTarget(null);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `supplier-ledger-${supplier.supplier_code}-${format(new Date(), "yyyy-MM-dd")}.csv`,
      ["Date", "Type", "Reference", "Description", "Debit (Purchase)", "Credit (Paid)", "Running Payable"],
      data.ledger.rows.map((r) => [
        r.date,
        r.type,
        r.referenceNumber,
        r.description,
        r.debit,
        r.credit,
        r.runningBalance,
      ])
    );
  };

  const businessName = data.settings?.business_name ?? "Fazal Sattar & Sons";

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Button asChild variant="outline" size="sm">
          <Link href="/suppliers">
            <ArrowLeft className="h-4 w-4" />
            Back to Suppliers
          </Link>
        </Button>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => setPayOpen(true)}
            disabled={maxPayable <= 0}
          >
            <Plus className="h-4 w-4" />
            Pay Supplier
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={handleExportCsv}
            disabled={data.ledger.rows.length === 0}
          >
            <Download className="h-4 w-4" />
            CSV
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print Ledger
          </Button>
        </div>
      </div>

      {/* Date Range */}
      <div className="no-print flex flex-wrap items-end gap-3 rounded-xl border border-border bg-white p-4">
        <div className="space-y-1">
          <Label className="text-xs">From Date</Label>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">To Date</Label>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <Button type="button" variant="outline" onClick={() => applyDateFilter(from, to)}>
          Apply Filter
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            setFrom("");
            setTo("");
            applyDateFilter("", "");
          }}
        >
          Clear
        </Button>
      </div>

      {/* Printable Ledger */}
      <div className="print-sheet space-y-5 rounded-xl border border-border bg-white p-6">
        <div className="border-b border-border pb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {businessName} — Supplier Ledger
          </p>
          <h2 className="mt-1 text-2xl font-bold text-slate-900">{supplier.name}</h2>
          <p className="text-xs text-muted-foreground">
            {supplier.supplier_code}
            {supplier.phone ? ` • ${supplier.phone}` : ""}
            {supplier.business_info ? ` • ${supplier.business_info}` : ""}
            {supplier.address ? ` • ${supplier.address}` : ""}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Purchases + Opening</CardDescription>
              <CardTitle className="text-xl tabular-nums">
                {formatPKR(data.ledger.totalDebit)}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Paid to Supplier</CardDescription>
              <CardTitle className="text-xl text-emerald-700 tabular-nums">
                {formatPKR(data.ledger.totalCredit)}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Outstanding Payable</CardDescription>
              <CardTitle className="text-xl text-amber-700 tabular-nums">
                {formatPKR(supplier.outstanding_payable)}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-xs text-muted-foreground">
              Period closing: {formatPKR(data.ledger.closingBalance)}
            </CardContent>
          </Card>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Reference</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="text-right">Purchase</TableHead>
              <TableHead className="text-right">Paid</TableHead>
              <TableHead className="text-right">Running Payable</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.ledger.broughtForwardBalance !== 0 && (
              <TableRow className="bg-slate-50/80 font-medium">
                <TableCell>{fromDate || supplier.created_at.slice(0, 10)}</TableCell>
                <TableCell>Opening</TableCell>
                <TableCell className="font-mono text-xs">B/F</TableCell>
                <TableCell>Opening / brought-forward payable</TableCell>
                <TableCell className="text-right tabular-nums">
                  {formatPKR(data.ledger.broughtForwardBalance)}
                </TableCell>
                <TableCell className="text-right">—</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">
                  {formatPKR(data.ledger.broughtForwardBalance)}
                </TableCell>
              </TableRow>
            )}

            {data.ledger.rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                  No supplier transactions in this period.
                </TableCell>
              </TableRow>
            ) : (
              data.ledger.rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.date}</TableCell>
                  <TableCell className="capitalize">{r.type}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {r.href ? (
                      <Link href={r.href} className="text-primary hover:underline">
                        {r.referenceNumber}
                      </Link>
                    ) : (
                      r.referenceNumber
                    )}
                  </TableCell>
                  <TableCell>{r.description}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.debit > 0 ? formatPKR(r.debit) : "—"}
                  </TableCell>
                  <TableCell className="text-right text-emerald-700 tabular-nums">
                    {r.credit > 0 ? formatPKR(r.credit) : "—"}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatPKR(r.runningBalance)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Supplier Payment History (with Reversal & Receipt links) */}
      <Card className="no-print">
        <CardHeader>
          <CardTitle>Supplier Payment History</CardTitle>
          <CardDescription>Immutable payment records &amp; printable vouchers</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Voucher #</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Method</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.payments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-6 text-center text-muted-foreground">
                    No payments made to this supplier yet.
                  </TableCell>
                </TableRow>
              ) : (
                data.payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs">
                      <Link
                        href={`/suppliers/payments/${p.id}`}
                        className="text-primary hover:underline"
                      >
                        {p.payment_number}
                      </Link>
                    </TableCell>
                    <TableCell>{p.payment_date}</TableCell>
                    <TableCell className="capitalize">{p.payment_method}</TableCell>
                    <TableCell className="text-right font-semibold text-emerald-700 tabular-nums">
                      {formatPKR(p.amount)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={p.status} />
                    </TableCell>
                    <TableCell className="flex items-center gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link href={`/suppliers/payments/${p.id}`}>
                          <Printer className="h-3.5 w-3.5" />
                          Receipt
                        </Link>
                      </Button>
                      {p.status === "completed" && !p.is_initial_purchase_payment && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="text-red-700"
                          onClick={() =>
                            setReverseTarget({ id: p.id, number: p.payment_number })
                          }
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reverse
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Pay Supplier Modal */}
      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-primary" />
              Pay Supplier: {supplier.name}
            </DialogTitle>
            <DialogDescription>
              Current payable balance: {formatPKR(maxPayable)}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handlePaySubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="spay-date">Payment Date</Label>
                <Input
                  id="spay-date"
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="spay-amt">Amount (PKR)</Label>
                  <button
                    type="button"
                    className="text-xs font-medium text-primary hover:underline cursor-pointer"
                    onClick={() => setAmount(String(maxPayable))}
                  >
                    Pay Full
                  </button>
                </div>
                <Input
                  id="spay-amt"
                  type="number"
                  min={1}
                  max={maxPayable}
                  step="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
                {exceedsPayable && (
                  <p className="text-xs text-red-600">
                    Exceeds payable balance ({formatPKR(maxPayable)}).
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Payment Method</Label>
                <Select
                  value={method}
                  onValueChange={(v) => setMethod(v as PaymentMethod)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="bank">Bank</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="spay-ref">Reference #</Label>
                <Input
                  id="spay-ref"
                  value={refNum}
                  onChange={(e) => setRefNum(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="spay-notes">Notes</Label>
              <Textarea
                id="spay-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setPayOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting || exceedsPayable || Number(amount) <= 0}
              >
                {submitting ? "Saving..." : "Record Payment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(reverseTarget)}
        onOpenChange={(open) => {
          if (!open) setReverseTarget(null);
        }}
        title={`Reverse Payment ${reverseTarget?.number ?? ""}?`}
        description="Marks this supplier payment as reversed and restores the payable balance."
        confirmLabel="Reverse Payment"
        requireReason
        isSubmitting={submitting}
        onConfirm={handleReverse}
      />
    </div>
  );
}
