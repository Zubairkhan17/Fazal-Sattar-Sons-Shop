"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Download, Plus, Printer, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import type { LegacyColumnDef } from "@tanstack/react-table/legacy";
import type { Customer, PaymentMethod, RiceMarka, Sale, SaleType } from "@/types/database";
import { recordSaleAction } from "@/actions/sales";
import { formatPKR, multiplyQtyByPKR, subtractPKR } from "@/lib/money";
import { formatBagsWithKg } from "@/lib/units";
import { downloadCsv } from "@/lib/csv";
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

interface SalesViewProps {
  sales: Sale[];
  customers: Customer[];
  markas: RiceMarka[];
  openOnLoad?: boolean;
}

export function SalesView({
  sales,
  customers,
  markas,
  openOnLoad = false,
}: SalesViewProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(openOnLoad);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (openOnLoad) {
      setModalOpen(true);
    }
  }, [openOnLoad]);

  // Filters
  const [customerFilter, setCustomerFilter] = useState("all");
  const [markaFilter, setMarkaFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Form state
  const [saleDate, setSaleDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const [markaId, setMarkaId] = useState(markas[0]?.id ?? "");
  const [bags, setBags] = useState("10");
  const [pricePerBag, setPricePerBag] = useState("6000");
  const [amountReceived, setAmountReceived] = useState("0");
  const [saleType, setSaleType] = useState<SaleType>("wholesale");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [notes, setNotes] = useState("");

  const selectedMarka = markas.find((m) => m.id === markaId);
  const availableStock = selectedMarka?.current_stock_bags ?? 0;

  const parsedBags = Number.isInteger(Number(bags)) && Number(bags) > 0 ? Number(bags) : 0;
  const parsedPrice = Number(pricePerBag) > 0 ? Number(pricePerBag) : 0;
  const totalAmount = parsedBags > 0 && parsedPrice > 0 ? multiplyQtyByPKR(parsedBags, parsedPrice) : 0;
  const parsedReceived = Number(amountReceived) >= 0 ? Number(amountReceived) : 0;
  const remainingBalance = Math.max(0, subtractPKR(totalAmount, parsedReceived));
  const exceedsStock = parsedBags > availableStock;

  const filteredSales = useMemo(() => {
    return sales.filter((s) => {
      if (customerFilter !== "all" && s.customer_id !== customerFilter) return false;
      if (
        markaFilter !== "all" &&
        !(s.sale_items ?? []).some((item) => item.marka_id === markaFilter)
      ) {
        return false;
      }
      if (fromDate && s.sale_date < fromDate) return false;
      if (toDate && s.sale_date > toDate) return false;
      return true;
    });
  }, [sales, customerFilter, markaFilter, fromDate, toDate]);

  const handleOpenCreate = () => {
    if (!customerId && customers[0]) setCustomerId(customers[0].id);
    if (!markaId && markas[0]) setMarkaId(markas[0].id);
    setModalOpen(true);
  };

  const handleExportCsv = () => {
    if (filteredSales.length === 0) {
      toast.info("No sales rows to export.");
      return;
    }
    downloadCsv(
      `fazal-sattar-sales-${format(new Date(), "yyyy-MM-dd")}.csv`,
      [
        "Invoice #",
        "Date",
        "Customer",
        "Sale Type",
        "Marka",
        "Bags",
        "KG",
        "Price/Bag",
        "Total",
        "Received",
        "Remaining",
        "Payment Status",
        "Record Status",
      ],
      filteredSales.map((s) => {
        const item = s.sale_items?.[0];
        return [
          s.invoice_number,
          s.sale_date,
          s.customers?.name ?? "",
          s.sale_type,
          item?.rice_markas?.name ?? "",
          item?.bags ?? 0,
          item?.kg_equivalent ?? 0,
          item?.price_per_bag ?? 0,
          s.total_amount,
          s.amount_received,
          s.remaining_balance,
          s.payment_status,
          s.status,
        ];
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (exceedsStock) {
      toast.error(`Only ${availableStock} bags of ${selectedMarka?.name} available in stock.`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await recordSaleAction({
        sale_date: saleDate,
        customer_id: customerId,
        marka_id: markaId,
        bags: Number(bags),
        price_per_bag: Number(pricePerBag),
        amount_received: Number(amountReceived || 0),
        sale_type: saleType,
        payment_method: paymentMethod,
        notes,
      });

      if (!res.success) {
        toast.error(res.error ?? "Failed to record sale.");
        return;
      }

      toast.success("Sale recorded and invoice generated.");
      setModalOpen(false);
      setNotes("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const columns = useMemo<LegacyColumnDef<Sale, unknown>[]>(
    () => [
      {
        accessorKey: "invoice_number",
        header: "Invoice #",
        cell: ({ row }) => (
          <Link
            href={`/sales/${row.original.id}`}
            className="font-mono text-xs font-semibold text-primary hover:underline"
          >
            {row.original.invoice_number}
          </Link>
        ),
      },
      {
        accessorKey: "sale_date",
        header: "Date",
      },
      {
        id: "customer",
        header: "Customer",
        accessorFn: (r) => r.customers?.name ?? "Unknown",
        cell: ({ row }) => (
          <div>
            <Link
              href={`/customers/${row.original.customer_id}`}
              className="font-medium hover:underline"
            >
              {row.original.customers?.name ?? "—"}
            </Link>
            <p className="text-xs capitalize text-muted-foreground">
              {row.original.sale_type}
            </p>
          </div>
        ),
      },
      {
        id: "marka",
        header: "Marka & Bags",
        accessorFn: (r) =>
          r.sale_items?.map((i) => i.rice_markas?.name).join(", ") ?? "",
        cell: ({ row }) => {
          const item = row.original.sale_items?.[0];
          if (!item) return "—";
          return (
            <div>
              <p className="font-medium">{item.rice_markas?.name ?? "—"}</p>
              <p className="text-xs text-muted-foreground">
                {formatBagsWithKg(item.bags)} @ {formatPKR(item.price_per_bag)}
              </p>
            </div>
          );
        },
      },
      {
        accessorKey: "total_amount",
        header: "Total",
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {formatPKR(row.original.total_amount)}
          </span>
        ),
      },
      {
        accessorKey: "amount_received",
        header: "Received",
        cell: ({ row }) => (
          <span className="text-emerald-700 tabular-nums">
            {formatPKR(row.original.amount_received)}
          </span>
        ),
      },
      {
        accessorKey: "remaining_balance",
        header: "Balance",
        cell: ({ row }) => (
          <span className="font-medium text-red-700 tabular-nums">
            {formatPKR(row.original.remaining_balance)}
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        cell: ({ row }) => (
          <StatusBadge
            status={
              row.original.status === "voided"
                ? "voided"
                : row.original.payment_status
            }
          />
        ),
      },
      {
        id: "actions",
        header: "Invoice",
        enableSorting: false,
        cell: ({ row }) => (
          <Button asChild size="sm" variant="outline">
            <Link href={`/sales/${row.original.id}`}>
              <Printer className="h-3.5 w-3.5" />
              Print
            </Link>
          </Button>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="grid gap-3 rounded-xl border border-border bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="space-y-1">
          <Label className="text-xs">Customer</Label>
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
          <Label className="text-xs">Rice Marka</Label>
          <Select value={markaFilter} onValueChange={setMarkaFilter}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Markas</SelectItem>
              {markas.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.name}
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

        <div className="flex items-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={() => {
              setCustomerFilter("all");
              setMarkaFilter("all");
              setFromDate("");
              setToDate("");
            }}
          >
            Reset
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleExportCsv}
            title="Export to CSV"
          >
            <Download className="h-4 w-4" />
            CSV
          </Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredSales}
        searchPlaceholder="Search invoice #, customer, or Marka..."
        emptyTitle="No sales recorded yet"
        emptyDescription="Click 'New Sale' to sell bags (Boriyan) and automatically update stock & customer Khata."
        toolbarExtra={
          <Button type="button" onClick={handleOpenCreate}>
            <Plus className="h-4 w-4" />
            New Sale
          </Button>
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5 text-primary" />
              Record New Rice Sale
            </DialogTitle>
            <DialogDescription>
              Prices can vary per customer. Stock is verified and deducted automatically.
            </DialogDescription>
          </DialogHeader>

          {(customers.length === 0 || markas.length === 0) && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
              <p className="font-semibold">Before recording a sale:</p>
              <div className="flex flex-wrap gap-2">
                {customers.length === 0 && (
                  <Button asChild size="sm" variant="outline">
                    <Link href="/customers">Add a Customer</Link>
                  </Button>
                )}
                {markas.length === 0 && (
                  <Button asChild size="sm" variant="outline">
                    <Link href="/inventory">Add a Rice Marka &amp; Stock</Link>
                  </Button>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="sale-date">Sale Date</Label>
                <Input
                  id="sale-date"
                  type="date"
                  value={saleDate}
                  onChange={(e) => setSaleDate(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label>Customer</Label>
                <Select value={customerId} onValueChange={setCustomerId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select customer" />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} ({c.customer_code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Rice Marka</Label>
                <Select value={markaId} onValueChange={setMarkaId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select Marka" />
                  </SelectTrigger>
                  <SelectContent>
                    {markas.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.name} ({m.current_stock_bags} bags)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  In stock: {availableStock} bags
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sale-bags">Bags (Whole Boriyan)</Label>
                <Input
                  id="sale-bags"
                  type="number"
                  min={1}
                  step={1}
                  value={bags}
                  onChange={(e) => setBags(e.target.value)}
                  required
                />
                {exceedsStock ? (
                  <p className="text-xs font-medium text-red-600">
                    Exceeds available stock ({availableStock} bags)!
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {parsedBags > 0 ? formatBagsWithKg(parsedBags) : "Whole bags only"}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sale-price">Selling Price / Bag (PKR)</Label>
                <Input
                  id="sale-price"
                  type="number"
                  min={1}
                  step="1"
                  value={pricePerBag}
                  onChange={(e) => setPricePerBag(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Live Totals */}
            <div className="grid gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 sm:grid-cols-3">
              <div>
                <p className="text-xs text-emerald-900/70">Total Amount</p>
                <p className="text-base font-bold text-emerald-950 tabular-nums">
                  {formatPKR(totalAmount)}
                </p>
              </div>
              <div>
                <p className="text-xs text-emerald-900/70">Received Now</p>
                <p className="text-base font-semibold text-emerald-800 tabular-nums">
                  {formatPKR(parsedReceived)}
                </p>
              </div>
              <div>
                <p className="text-xs text-emerald-900/70">Remaining Balance</p>
                <p className="text-base font-bold text-red-700 tabular-nums">
                  {formatPKR(remainingBalance)}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="sale-received">Amount Received (PKR)</Label>
                <Input
                  id="sale-received"
                  type="number"
                  min={0}
                  max={totalAmount || undefined}
                  step="1"
                  value={amountReceived}
                  onChange={(e) => setAmountReceived(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Sale Type</Label>
                <Select
                  value={saleType}
                  onValueChange={(v) => setSaleType(v as SaleType)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="wholesale">Wholesale</SelectItem>
                    <SelectItem value="retail">Retail</SelectItem>
                  </SelectContent>
                </Select>
              </div>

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
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sale-notes">Notes (Optional)</Label>
              <Textarea
                id="sale-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Bilty, vehicle #, delivery remarks..."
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
                disabled={submitting || totalAmount <= 0 || exceedsStock}
              >
                {submitting ? "Saving..." : "Save Sale & Invoice"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
