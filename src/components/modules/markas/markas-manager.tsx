"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Edit2, Eye, Plus, Power, Wheat } from "lucide-react";
import { toast } from "sonner";
import type { LegacyColumnDef } from "@tanstack/react-table/legacy";
import type { RiceMarka } from "@/types/database";
import {
  createMarkaAction,
  toggleMarkaActiveAction,
  updateMarkaAction,
} from "@/actions/markas";
import { formatPKR } from "@/lib/money";
import { formatBagsWithKg } from "@/lib/units";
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

export function MarkasManager({ markas }: { markas: RiceMarka[] }) {
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RiceMarka | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [openingStock, setOpeningStock] = useState("0");
  const [openingCost, setOpeningCost] = useState("0");
  const [lowThreshold, setLowThreshold] = useState("20");

  const openCreate = () => {
    setEditing(null);
    setName("");
    setDescription("");
    setOpeningStock("0");
    setOpeningCost("0");
    setLowThreshold("20");
    setModalOpen(true);
  };

  const openEdit = (marka: RiceMarka) => {
    setEditing(marka);
    setName(marka.name);
    setDescription(marka.description ?? "");
    setOpeningStock(String(marka.opening_stock_bags));
    setOpeningCost(String(marka.avg_cost_per_bag));
    setLowThreshold(String(marka.low_stock_threshold));
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = editing
        ? await updateMarkaAction({
            id: editing.id,
            name,
            description,
            low_stock_threshold: Number(lowThreshold || 0),
          })
        : await createMarkaAction({
            name,
            description,
            opening_stock_bags: Number(openingStock || 0),
            opening_cost_per_bag: Number(openingCost || 0),
            low_stock_threshold: Number(lowThreshold || 0),
          });

      if (!res.success) {
        toast.error(res.error ?? "Failed to save Marka.");
        return;
      }

      toast.success(editing ? "Marka updated." : "Marka added.");
      setModalOpen(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (marka: RiceMarka) => {
    const res = await toggleMarkaActiveAction(marka.id, !marka.is_active);
    if (!res.success) {
      toast.error(res.error ?? "Unable to update Marka status.");
      return;
    }
    toast.success(`${marka.name} ${marka.is_active ? "disabled" : "enabled"}.`);
    router.refresh();
  };

  const columns = useMemo<LegacyColumnDef<RiceMarka, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Marka / Variety",
        cell: ({ row }) => (
          <div>
            <Link
              href={`/inventory/${row.original.id}`}
              className="font-semibold text-primary hover:underline"
            >
              {row.original.name}
            </Link>
            {row.original.description && (
              <p className="text-xs text-muted-foreground">{row.original.description}</p>
            )}
          </div>
        ),
      },
      {
        accessorKey: "current_stock_bags",
        header: "Current Stock",
        cell: ({ row }) => {
          const isLow =
            row.original.is_active &&
            row.original.current_stock_bags <= row.original.low_stock_threshold;
          return (
            <div>
              <span
                className={`font-semibold tabular-nums ${
                  isLow ? "text-amber-700" : "text-slate-900"
                }`}
              >
                {formatBagsWithKg(row.original.current_stock_bags)}
              </span>
              {isLow && (
                <p className="text-xs text-amber-700">
                  Low stock (threshold: {row.original.low_stock_threshold} bags)
                </p>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "avg_cost_per_bag",
        header: "Avg Cost / Bag",
        cell: ({ row }) => (
          <span className="tabular-nums">
            {formatPKR(row.original.avg_cost_per_bag)}
          </span>
        ),
      },
      {
        accessorKey: "total_inventory_cost",
        header: "Stock Value",
        cell: ({ row }) => (
          <span className="font-medium tabular-nums">
            {formatPKR(row.original.total_inventory_cost)}
          </span>
        ),
      },
      {
        accessorKey: "is_active",
        header: "Status",
        cell: ({ row }) => (
          <Badge variant={row.original.is_active ? "success" : "secondary"}>
            {row.original.is_active ? "Active" : "Disabled"}
          </Badge>
        ),
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <Button asChild size="sm" variant="outline">
              <Link href={`/inventory/${row.original.id}`}>
                <Eye className="h-3.5 w-3.5" />
                History
              </Link>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => openEdit(row.original)}
              title="Edit Marka"
            >
              <Edit2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => handleToggle(row.original)}
              title={row.original.is_active ? "Disable Marka" : "Enable Marka"}
            >
              <Power
                className={`h-3.5 w-3.5 ${
                  row.original.is_active ? "text-emerald-700" : "text-slate-400"
                }`}
              />
            </Button>
          </div>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        data={markas}
        searchPlaceholder="Search rice Marka..."
        emptyTitle="No Rice Markas configured"
        emptyDescription="Add your rice varieties (e.g. Super Kernel, 1121, Kainat) to start tracking stock."
        toolbarExtra={
          <Button type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Marka
          </Button>
        }
      />

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wheat className="h-5 w-5 text-primary" />
              {editing ? "Edit Rice Marka" : "Add Rice Marka"}
            </DialogTitle>
            <DialogDescription>
              Each Marka tracks its own bags (1 Bori = 20 KG) and weighted average cost.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="marka-name">Marka Name *</Label>
              <Input
                id="marka-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Super Kernel"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="marka-desc">Description (Optional)</Label>
              <Textarea
                id="marka-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Grain type, steam/sella/raw details"
              />
            </div>

            {!editing && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="marka-opening">Opening Stock (Bags)</Label>
                  <Input
                    id="marka-opening"
                    type="number"
                    min={0}
                    step={1}
                    value={openingStock}
                    onChange={(e) => setOpeningStock(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="marka-cost">Opening Cost / Bag (PKR)</Label>
                  <Input
                    id="marka-cost"
                    type="number"
                    min={0}
                    step="1"
                    value={openingCost}
                    onChange={(e) => setOpeningCost(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="marka-threshold">Low Stock Alert Threshold (Bags)</Label>
              <Input
                id="marka-threshold"
                type="number"
                min={0}
                step={1}
                value={lowThreshold}
                onChange={(e) => setLowThreshold(e.target.value)}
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
                {submitting ? "Saving..." : editing ? "Save Changes" : "Create Marka"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
