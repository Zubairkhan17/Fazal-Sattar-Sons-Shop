"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Plus, Printer, Wallet } from "lucide-react";
import { toast } from "sonner";
import type { LegacyColumnDef } from "@tanstack/react-table/legacy";
import type { Customer, CustomerPayment, PaymentMethod } from "@/types/database";
import { recordCustomerPaymentAction } from "@/actions/payments";
import { formatPKR } from "@/lib/money";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

interface PaymentsViewProps {
  payments: CustomerPayment[];
  customers: Customer[];
  initialCustomerId?: string;
  openOnLoad?: boolean;
}

export function PaymentsView({
  payments,
  customers,
  initialCustomerId,
  openOnLoad = false,
}: PaymentsViewProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(Boolean(initialCustomerId) || openOnLoad);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (openOnLoad) {
      setModalOpen(true);
    }
  }, [openOnLoad]);

  // Filters
  const [customerFilter, setCustomerFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Form
  const debtors = customers.filter((c) => Number(c.outstanding_balance) > 0);
  const [customerId, setCustomerId] = useState(
    initialCustomerId || debtors[0]?.id || customers[0]?.id || ""
  );
  const [paymentDate, setPaymentDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [notes, setNotes] = useState("");

  const selectedCustomer = customers.find((c) => c.id === customerId);
  const maxAllowed = Number(selectedCustomer?.outstanding_balance ?? 0);
  const exceedsBalance = Number(amount) > maxAllowed;

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      if (customerFilter !== "all" && p.customer_id !== customerFilter) return false;
      if (fromDate && p.payment_date < fromDate) return false;
      if (toDate && p.payment_date > toDate) return false;
      return true;
    });
  }, [payments, customerFilter, fromDate, toDate]);

  const handleOpenCreate = () => {
    if (!customerId && (debtors[0] || customers[0])) {
      setCustomerId((debtors[0] ?? customers[0]).id);
    }
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (exceedsBalance) {
      toast.error(`Amount exceeds customer's outstanding balance (${formatPKR(maxAllowed)}).`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await recordCustomerPaymentAction({
        customer_id: customerId,
        payment_date: paymentDate,
        amount: Number(amount),
        payment_method: paymentMethod,
        reference_number: referenceNumber,
        notes,
      });

      if (!res.success) {
        toast.error(res.error ?? "Failed to record payment.");
        return;
      }

      toast.success("Payment recorded and Khata balance updated.");
      setModalOpen(false);
      setAmount("");
      setReferenceNumber("");
      setNotes("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const columns = useMemo<LegacyColumnDef<CustomerPayment, unknown>[]>(
    () => [
      {
        accessorKey: "receipt_number",
        header: "Receipt #",
        cell: ({ row }) => (
          <Link
            href={`/payments/${row.original.id}`}
            className="font-mono text-xs font-semibold text-primary hover:underline"
          >
            {row.original.receipt_number}
          </Link>
        ),
      },
      {
        accessorKey: "payment_date",
        header: "Date",
      },
      {
        id: "customer",
        header: "Customer",
        accessorFn: (r) => r.customers?.name ?? "Unknown",
        cell: ({ row }) => (
          <Link
            href={`/khata?customerId=${row.original.customer_id}`}
            className="font-medium hover:underline"
          >
            {row.original.customers?.name ?? "—"}
          </Link>
        ),
      },
      {
        accessorKey: "payment_method",
        header: "Method",
        cell: ({ row }) => (
          <span className="capitalize">
            {row.original.payment_method}
            {row.original.is_initial_sale_payment ? " (At Sale)" : ""}
          </span>
        ),
      },
      {
        accessorKey: "reference_number",
        header: "Reference",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.reference_number ?? "—"}
          </span>
        ),
      },
      {
        accessorKey: "amount",
        header: "Amount",
        cell: ({ row }) => (
          <span className="font-semibold text-emerald-700 tabular-nums">
            {formatPKR(row.original.amount)}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        header: "Receipt",
        enableSorting: false,
        cell: ({ row }) => (
          <Button asChild size="sm" variant="outline">
            <Link href={`/payments/${row.original.id}`}>
              <Printer className="h-3.5 w-3.5" />
              Receipt
            </Link>
          </Button>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-xl border border-border bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1">
          <Label className="text-xs">Filter by Customer</Label>
          <Select value={customerFilter} onValueChange={setCustomerFilter}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Customers</SelectItem>
              {customers.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">From Date</Label>
          <Input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs">To Date</Label>
          <Input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
          />
        </div>

        <div className="flex items-end">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => {
              setCustomerFilter("all");
              setFromDate("");
              setToDate("");
            }}
          >
            Reset Filters
          </Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredPayments}
        searchPlaceholder="Search receipt #, customer, or reference..."
        emptyTitle="No customer payments yet"
        emptyDescription="Record subsequent customer payments here. Original sales and previous payments are always preserved."
        toolbarExtra={
          <Button type="button" onClick={handleOpenCreate}>
            <Plus className="h-4 w-4" />
            Record Payment
          </Button>
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-primary" />
              Collect Customer Payment
            </DialogTitle>
            <DialogDescription>
              Payments are recorded separately and never overwrite past sales or payments.
            </DialogDescription>
          </DialogHeader>

          {customers.length === 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
              <p className="font-semibold">No customers found yet.</p>
              <Button asChild size="sm" variant="outline">
                <Link href="/customers">Add a Customer First</Link>
              </Button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Customer</Label>
              <Select value={customerId} onValueChange={setCustomerId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select customer" />
                </SelectTrigger>
                <SelectContent>
                  {customers.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name} (Due: {formatPKR(c.outstanding_balance)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedCustomer && (
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                  <span>Current Outstanding Balance:</span>
                  <span className="font-bold text-red-700 tabular-nums">
                    {formatPKR(selectedCustomer.outstanding_balance)}
                  </span>
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="pay-date">Payment Date</Label>
                <Input
                  id="pay-date"
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="pay-amount">Amount (PKR)</Label>
                  {maxAllowed > 0 && (
                    <button
                      type="button"
                      className="text-xs font-medium text-primary hover:underline cursor-pointer"
                      onClick={() => setAmount(String(maxAllowed))}
                    >
                      Pay Full ({formatPKR(maxAllowed)})
                    </button>
                  )}
                </div>
                <Input
                  id="pay-amount"
                  type="number"
                  min={1}
                  max={maxAllowed > 0 ? maxAllowed : undefined}
                  step="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="10000"
                  required
                />
                {exceedsBalance && (
                  <p className="text-xs text-red-600">
                    Cannot exceed outstanding balance ({formatPKR(maxAllowed)}).
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Payment Method</Label>
                <Select
                  value={paymentMethod}
                  onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}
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
                <Label htmlFor="pay-ref">Reference # (Optional)</Label>
                <Input
                  id="pay-ref"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="Cheque / Bank slip #"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pay-notes">Notes (Optional)</Label>
              <Textarea
                id="pay-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  submitting || maxAllowed <= 0 || exceedsBalance || Number(amount) <= 0
                }
              >
                {submitting ? "Recording..." : "Save Payment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
