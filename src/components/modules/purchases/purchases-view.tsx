"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { PackagePlus, Plus, Printer } from "lucide-react";
import { toast } from "sonner";
import type { LegacyColumnDef } from "@tanstack/react-table/legacy";
import type { PaymentMethod, Purchase, RiceMarka, Supplier } from "@/types/database";
import { recordPurchaseAction } from "@/actions/purchases";
import { formatPKR, multiplyQtyByPKR, subtractPKR } from "@/lib/money";
import { formatBagsWithKg } from "@/lib/units";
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

interface PurchasesViewProps {
  purchases: Purchase[];
  suppliers: Supplier[];
  markas: RiceMarka[];
}

export function PurchasesView({ purchases, suppliers, markas }: PurchasesViewProps) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [supplierFilter, setSupplierFilter] = useState("all");
  const [markaFilter, setMarkaFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Form state
  const [purchaseDate, setPurchaseDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? "");
  const [markaId, setMarkaId] = useState(markas[0]?.id ?? "");
  const [bags, setBags] = useState("100");
  const [pricePerBag, setPricePerBag] = useState("5000");
  const [amountPaid, setAmountPaid] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [notes, setNotes] = useState("");

  const parsedBags = Number.isInteger(Number(bags)) && Number(bags) > 0 ? Number(bags) : 0;
  const parsedPrice = Number(pricePerBag) > 0 ? Number(pricePerBag) : 0;
  const totalAmount = parsedBags > 0 && parsedPrice > 0 ? multiplyQtyByPKR(parsedBags, parsedPrice) : 0;
  const parsedPaid = Number(amountPaid) >= 0 ? Number(amountPaid) : 0;
  const remainingPayable = Math.max(0, subtractPKR(totalAmount, parsedPaid));

  const filteredPurchases = useMemo(() => {
    return purchases.filter((p) => {
      if (supplierFilter !== "all" && p.supplier_id !== supplierFilter) return false;
      if (
        markaFilter !== "all" &&
        !(p.purchase_items ?? []).some((item) => item.marka_id === markaFilter)
      ) {
        return false;
      }
      if (fromDate && p.purchase_date < fromDate) return false;
      if (toDate && p.purchase_date > toDate) return false;
      return true;
    });
  }, [purchases, supplierFilter, markaFilter, fromDate, toDate]);

  const handleOpenCreate = () => {
    if (!supplierId && suppliers[0]) setSupplierId(suppliers[0].id);
    if (!markaId && markas[0]) setMarkaId(markas[0].id);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await recordPurchaseAction({
        purchase_date: purchaseDate,
        supplier_id: supplierId,
        marka_id: markaId,
        bags: Number(bags),
        purchase_price_per_bag: Number(pricePerBag),
        amount_paid: Number(amountPaid || 0),
        payment_method: paymentMethod,
        reference_number: referenceNumber,
        notes,
      });

      if (!res.success) {
        toast.error(res.error ?? "Failed to record purchase.");
        return;
      }

      toast.success("Purchase recorded and stock updated.");
      setModalOpen(false);
      setReferenceNumber("");
      setNotes("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const columns = useMemo<LegacyColumnDef<Purchase, unknown>[]>(
    () => [
      {
        accessorKey: "purchase_number",
        header: "Purchase #",
        cell: ({ row }) => (
          <Link
            href={`/purchases/${row.original.id}`}
            className="font-mono text-xs font-semibold text-primary hover:underline"
          >
            {row.original.purchase_number}
          </Link>
        ),
      },
      {
        accessorKey: "purchase_date",
        header: "Date",
      },
      {
        id: "supplier",
        header: "Supplier",
        accessorFn: (r) => r.suppliers?.name ?? "Unknown",
        cell: ({ row }) => (
          <Link
            href={`/suppliers/${row.original.supplier_id}`}
            className="font-medium hover:underline"
          >
            {row.original.suppliers?.name ?? "—"}
          </Link>
        ),
      },
      {
        id: "marka",
        header: "Marka & Bags",
        accessorFn: (r) =>
          r.purchase_items?.map((i) => i.rice_markas?.name).join(", ") ?? "",
        cell: ({ row }) => {
          const item = row.original.purchase_items?.[0];
          if (!item) return "—";
          return (
            <div>
              <p className="font-medium">{item.rice_markas?.name ?? "—"}</p>
              <p className="text-xs text-muted-foreground">
                {formatBagsWithKg(item.bags)} @ {formatPKR(item.purchase_price_per_bag)}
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
        accessorKey: "amount_paid",
        header: "Paid",
        cell: ({ row }) => (
          <span className="text-emerald-700 tabular-nums">
            {formatPKR(row.original.amount_paid)}
          </span>
        ),
      },
      {
        accessorKey: "remaining_payable",
        header: "Payable",
        cell: ({ row }) => (
          <span className="font-medium text-amber-700 tabular-nums">
            {formatPKR(row.original.remaining_payable)}
          </span>
        ),
      },
      {
        accessorKey: "payment_status",
        header: "Status",
        cell: ({ row }) => <StatusBadge status={row.original.payment_status} />,
      },
      {
        id: "actions",
        header: "Voucher",
        enableSorting: false,
        cell: ({ row }) => (
          <Button asChild size="sm" variant="outline">
            <Link href={`/purchases/${row.original.id}`}>
              <Printer className="h-3.5 w-3.5" />
              View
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
          <Label className="text-xs">Supplier</Label>
          <Select value={supplierFilter} onValueChange={setSupplierFilter}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Suppliers</SelectItem>
              {suppliers.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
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

        <div className="flex items-end">
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => {
              setSupplierFilter("all");
              setMarkaFilter("all");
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
        data={filteredPurchases}
        searchPlaceholder="Search purchase # or supplier..."
        emptyTitle="No purchases recorded yet"
        emptyDescription="Record a rice purchase from a supplier to increase Marka stock automatically."
        toolbarExtra={
          <Button type="button" onClick={handleOpenCreate}>
            <Plus className="h-4 w-4" />
            New Purchase
          </Button>
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PackagePlus className="h-5 w-5 text-primary" />
              Record Rice Purchase
            </DialogTitle>
            <DialogDescription>
              Automatically increases Marka inventory (1 Bori = 20 KG) and updates
              weighted average purchase cost.
            </DialogDescription>
          </DialogHeader>

          {(suppliers.length === 0 || markas.length === 0) && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
              <p className="font-semibold">Before recording a purchase:</p>
              <div className="flex flex-wrap gap-2">
                {suppliers.length === 0 && (
                  <Button asChild size="sm" variant="outline">
                    <Link href="/suppliers">Add a Supplier</Link>
                  </Button>
                )}
                {markas.length === 0 && (
                  <Button asChild size="sm" variant="outline">
                    <Link href="/inventory">Add a Rice Marka</Link>
                  </Button>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="pur-date">Purchase Date</Label>
                <Input
                  id="pur-date"
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label>Supplier / Dealer</Label>
                <Select value={supplierId} onValueChange={setSupplierId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select supplier" />
                  </SelectTrigger>
                  <SelectContent>
                    {suppliers.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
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
                        {m.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pur-bags">Bags (Whole Boriyan)</Label>
                <Input
                  id="pur-bags"
                  type="number"
                  min={1}
                  step={1}
                  value={bags}
                  onChange={(e) => setBags(e.target.value)}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  {parsedBags > 0 ? formatBagsWithKg(parsedBags) : "Whole numbers only"}
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="pur-price">Price / Bag (PKR)</Label>
                <Input
                  id="pur-price"
                  type="number"
                  min={1}
                  step="1"
                  value={pricePerBag}
                  onChange={(e) => setPricePerBag(e.target.value)}
                  required
                />
              </div>
            </div>

            {/* Live Calculation Summary */}
            <div className="grid gap-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 sm:grid-cols-3">
              <div>
                <p className="text-xs text-emerald-900/70">Total Purchase</p>
                <p className="text-base font-bold text-emerald-950 tabular-nums">
                  {formatPKR(totalAmount)}
                </p>
              </div>
              <div>
                <p className="text-xs text-emerald-900/70">Paid Now</p>
                <p className="text-base font-semibold text-emerald-800 tabular-nums">
                  {formatPKR(parsedPaid)}
                </p>
              </div>
              <div>
                <p className="text-xs text-emerald-900/70">Remaining Payable</p>
                <p className="text-base font-bold text-amber-800 tabular-nums">
                  {formatPKR(remainingPayable)}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="pur-paid">Amount Paid (PKR)</Label>
                <Input
                  id="pur-paid"
                  type="number"
                  min={0}
                  max={totalAmount || undefined}
                  step="1"
                  value={amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                />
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

              <div className="space-y-1.5">
                <Label htmlFor="pur-ref">Supplier Bill # (Optional)</Label>
                <Input
                  id="pur-ref"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="Bill / Bilty #"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pur-notes">Notes (Optional)</Label>
              <Textarea
                id="pur-notes"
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
              <Button type="submit" disabled={submitting || totalAmount <= 0}>
                {submitting ? "Recording..." : "Save Purchase"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
