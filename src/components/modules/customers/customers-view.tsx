"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Edit2, Plus, UserCheck } from "lucide-react";
import { toast } from "sonner";
import type { LegacyColumnDef } from "@tanstack/react-table/legacy";
import type { Customer, CustomerType } from "@/types/database";
import { createCustomerAction, updateCustomerAction } from "@/actions/customers";
import { formatPKR } from "@/lib/money";
import { DataTable } from "@/components/shared/data-table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

export function CustomersView({ customers }: { customers: Customer[] }) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [customerType, setCustomerType] = useState<CustomerType>("wholesale");
  const [openingBalance, setOpeningBalance] = useState("0");
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);

  const similarMatch = useMemo(() => {
    if (editing || !name.trim()) return null;
    const lower = name.trim().toLowerCase();
    const cleanPhone = phone.trim();
    return (
      customers.find(
        (c) =>
          c.name.toLowerCase() === lower ||
          (cleanPhone && c.phone && c.phone.trim() === cleanPhone)
      ) ?? null
    );
  }, [customers, editing, name, phone]);

  const openCreateModal = () => {
    setEditing(null);
    setName("");
    setPhone("");
    setAddress("");
    setNotes("");
    setCustomerType("wholesale");
    setOpeningBalance("0");
    setConfirmDuplicate(false);
    setModalOpen(true);
  };

  const openEditModal = (customer: Customer) => {
    setEditing(customer);
    setName(customer.name);
    setPhone(customer.phone ?? "");
    setAddress(customer.address ?? "");
    setNotes(customer.notes ?? "");
    setCustomerType(customer.customer_type);
    setOpeningBalance(String(customer.opening_balance));
    setConfirmDuplicate(false);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = editing
        ? await updateCustomerAction({
            id: editing.id,
            name,
            phone,
            address,
            notes,
            customer_type: customerType,
          })
        : await createCustomerAction({
            name,
            phone,
            address,
            notes,
            customer_type: customerType,
            opening_balance: Number(openingBalance || 0),
            confirm_duplicate: confirmDuplicate,
          });

      if (!res.success) {
        toast.error(res.error ?? "Failed to save customer.");
        return;
      }

      toast.success(editing ? "Customer updated." : "Customer added.");
      setModalOpen(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const columns = useMemo<LegacyColumnDef<Customer, unknown>[]>(
    () => [
      {
        accessorKey: "customer_code",
        header: "Code",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.customer_code}
          </span>
        ),
      },
      {
        accessorKey: "name",
        header: "Customer",
        cell: ({ row }) => (
          <div>
            <Link
              href={`/customers/${row.original.id}`}
              className="font-semibold text-primary hover:underline"
            >
              {row.original.name}
            </Link>
            <p className="text-xs text-muted-foreground">
              {row.original.phone || "No phone number"}
              {row.original.address ? ` • ${row.original.address}` : ""}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "customer_type",
        header: "Type",
        cell: ({ row }) => (
          <Badge variant="secondary" className="capitalize">
            {row.original.customer_type}
          </Badge>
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
        accessorKey: "outstanding_balance",
        header: "Balance Due",
        cell: ({ row }) => {
          const bal = Number(row.original.outstanding_balance);
          return (
            <span
              className={`font-semibold tabular-nums ${
                bal > 0 ? "text-red-700" : "text-slate-600"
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
              <Link href={`/khata?customerId=${row.original.id}`}>
                <BookOpen className="h-3.5 w-3.5" />
                Khata
              </Link>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => openEditModal(row.original)}
              title="Edit customer"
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
        data={customers}
        searchPlaceholder="Search by name, code, or phone..."
        emptyTitle="No customers added yet"
        emptyDescription="Add your wholesale and retail buyers to record sales and manage their Khata."
        toolbarExtra={
          <Button type="button" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Customer
          </Button>
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-primary" />
              {editing ? "Edit Customer" : "Add New Customer"}
            </DialogTitle>
            <DialogDescription>
              Phone number is optional; every customer receives a unique customer code.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cust-name">Customer Name *</Label>
              <Input
                id="cust-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Haji Akram Traders"
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cust-phone">Phone Number (Optional)</Label>
                <Input
                  id="cust-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0300-1234567"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Customer Type</Label>
                <Select
                  value={customerType}
                  onValueChange={(v) => setCustomerType(v as CustomerType)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="wholesale">Wholesale</SelectItem>
                    <SelectItem value="retail">Retail</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {!editing && (
              <div className="space-y-1.5">
                <Label htmlFor="cust-opening">
                  Opening Udhar Balance (PKR, Optional)
                </Label>
                <Input
                  id="cust-opening"
                  type="number"
                  min={0}
                  step="1"
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Use only if migrating an old register balance from before using this app.
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="cust-address">Address (Optional)</Label>
              <Input
                id="cust-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Grain Market / Mandi address"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cust-notes">Notes (Optional)</Label>
              <Textarea
                id="cust-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Payment terms, shop reference, etc."
              />
            </div>

            {similarMatch && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
                <p className="font-semibold">
                  Possible duplicate found: {similarMatch.name} ({similarMatch.customer_code})
                </p>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmDuplicate}
                    onChange={(e) => setConfirmDuplicate(e.target.checked)}
                    className="rounded border-amber-400"
                  />
                  <span>Allow similar/duplicate entry (this is a different person)</span>
                </label>
              </div>
            )}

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
                {submitting ? "Saving..." : editing ? "Save Changes" : "Create Customer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
