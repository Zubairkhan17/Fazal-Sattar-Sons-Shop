"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Edit2, Plus, Truck } from "lucide-react";
import { toast } from "sonner";
import type { LegacyColumnDef } from "@tanstack/react-table/legacy";
import type { Supplier } from "@/types/database";
import { createSupplierAction, updateSupplierAction } from "@/actions/suppliers";
import { formatPKR } from "@/lib/money";
import { DataTable } from "@/components/shared/data-table";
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

export function SuppliersView({ suppliers }: { suppliers: Supplier[] }) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [businessInfo, setBusinessInfo] = useState("");
  const [notes, setNotes] = useState("");
  const [openingPayable, setOpeningPayable] = useState("0");

  const openCreate = () => {
    setEditing(null);
    setName("");
    setPhone("");
    setAddress("");
    setBusinessInfo("");
    setNotes("");
    setOpeningPayable("0");
    setModalOpen(true);
  };

  const openEdit = (supplier: Supplier) => {
    setEditing(supplier);
    setName(supplier.name);
    setPhone(supplier.phone ?? "");
    setAddress(supplier.address ?? "");
    setBusinessInfo(supplier.business_info ?? "");
    setNotes(supplier.notes ?? "");
    setOpeningPayable(String(supplier.opening_payable));
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = editing
        ? await updateSupplierAction({
            id: editing.id,
            name,
            phone,
            address,
            business_info: businessInfo,
            notes,
          })
        : await createSupplierAction({
            name,
            phone,
            address,
            business_info: businessInfo,
            notes,
            opening_payable: Number(openingPayable || 0),
          });

      if (!res.success) {
        toast.error(res.error ?? "Failed to save supplier.");
        return;
      }

      toast.success(editing ? "Supplier updated." : "Supplier added.");
      setModalOpen(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const columns = useMemo<LegacyColumnDef<Supplier, unknown>[]>(
    () => [
      {
        accessorKey: "supplier_code",
        header: "Code",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.supplier_code}
          </span>
        ),
      },
      {
        accessorKey: "name",
        header: "Supplier / Dealer",
        cell: ({ row }) => (
          <div>
            <Link
              href={`/suppliers/${row.original.id}`}
              className="font-semibold text-primary hover:underline"
            >
              {row.original.name}
            </Link>
            <p className="text-xs text-muted-foreground">
              {row.original.phone || "No phone"}
              {row.original.business_info ? ` • ${row.original.business_info}` : ""}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "total_purchases_amount",
        header: "Total Purchases",
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatPKR(row.original.total_purchases_amount)}
          </span>
        ),
      },
      {
        accessorKey: "total_payments_amount",
        header: "Total Paid",
        cell: ({ row }) => (
          <span className="text-emerald-700 tabular-nums">
            {formatPKR(row.original.total_payments_amount)}
          </span>
        ),
      },
      {
        accessorKey: "outstanding_payable",
        header: "Payable Balance",
        cell: ({ row }) => {
          const bal = Number(row.original.outstanding_payable);
          return (
            <span
              className={`font-semibold tabular-nums ${
                bal > 0 ? "text-amber-700" : "text-slate-600"
              }`}
            >
              {formatPKR(bal)}
            </span>
          );
        },
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <Button asChild size="sm" variant="outline">
              <Link href={`/suppliers/${row.original.id}`}>
                <BookOpen className="h-3.5 w-3.5" />
                Ledger
              </Link>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => openEdit(row.original)}
              title="Edit supplier"
            >
              <Edit2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        data={suppliers}
        searchPlaceholder="Search suppliers by name or phone..."
        emptyTitle="No suppliers added yet"
        emptyDescription="Add your rice mills or dealers to record stock purchases and track payables."
        toolbarExtra={
          <Button type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Supplier
          </Button>
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="h-5 w-5 text-primary" />
              {editing ? "Edit Supplier" : "Add New Supplier"}
            </DialogTitle>
            <DialogDescription>
              Manage rice dealers, mills, and broker contacts.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="sup-name">Supplier Name *</Label>
              <Input
                id="sup-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Al-Madina Rice Mills"
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="sup-phone">Phone Number</Label>
                <Input
                  id="sup-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0300-1234567"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sup-biz">Mill / Business Info</Label>
                <Input
                  id="sup-biz"
                  value={businessInfo}
                  onChange={(e) => setBusinessInfo(e.target.value)}
                  placeholder="City / Commission agent"
                />
              </div>
            </div>

            {!editing && (
              <div className="space-y-1.5">
                <Label htmlFor="sup-opening">Opening Payable (PKR, Optional)</Label>
                <Input
                  id="sup-opening"
                  type="number"
                  min={0}
                  step="1"
                  value={openingPayable}
                  onChange={(e) => setOpeningPayable(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="sup-address">Address</Label>
              <Input
                id="sup-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sup-notes">Notes</Label>
              <Textarea
                id="sup-notes"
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
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : editing ? "Save Changes" : "Create Supplier"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
