"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { AlertTriangle, ArrowLeftRight, PackageCheck, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import type { LegacyColumnDef } from "@tanstack/react-table/legacy";
import type { InventoryOverviewData } from "@/lib/queries/inventory";
import type { InventoryMovement } from "@/types/database";
import { recordStockAdjustmentAction } from "@/actions/inventory";
import { formatPKR, sumPKR } from "@/lib/money";
import { bagsToKg, formatBagsWithKg } from "@/lib/units";
import { KpiCard } from "@/components/shared/kpi-card";
import { DataTable } from "@/components/shared/data-table";
import { MarkasManager } from "@/components/modules/markas/markas-manager";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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

export function InventoryView({ data }: { data: InventoryOverviewData }) {
  const router = useRouter();
  const [adjOpen, setAdjOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [markaId, setMarkaId] = useState(data.markas[0]?.id ?? "");
  const [adjDate, setAdjDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [direction, setDirection] = useState<"in" | "out">("out");
  const [bags, setBags] = useState("1");
  const [unitCost, setUnitCost] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  const totalBags = data.markas.reduce((acc, m) => acc + Number(m.current_stock_bags), 0);
  const totalValue = sumPKR(data.markas.map((m) => Number(m.total_inventory_cost)));
  const lowStockCount = data.markas.filter(
    (m) => m.is_active && m.current_stock_bags <= m.low_stock_threshold
  ).length;

  const selectedMarka = data.markas.find((m) => m.id === markaId);

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await recordStockAdjustmentAction({
        marka_id: markaId,
        adjustment_date: adjDate,
        direction,
        bags: Number(bags || 0),
        unit_cost: direction === "in" && unitCost !== "" ? Number(unitCost) : undefined,
        reason,
        notes,
      });

      if (!res.success) {
        toast.error(res.error ?? "Failed to record adjustment.");
        return;
      }

      toast.success("Stock adjustment recorded.");
      setAdjOpen(false);
      setBags("1");
      setReason("");
      setNotes("");
      setUnitCost("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const movementColumns = useMemo<LegacyColumnDef<InventoryMovement, unknown>[]>(
    () => [
      {
        accessorKey: "movement_date",
        header: "Date",
      },
      {
        id: "marka",
        header: "Marka",
        accessorFn: (row) => row.rice_markas?.name ?? "Unknown",
        cell: ({ row }) => (
          <span className="font-medium">{row.original.rice_markas?.name ?? "—"}</span>
        ),
      },
      {
        accessorKey: "movement_type",
        header: "Type",
        cell: ({ row }) => (
          <Badge variant="secondary" className="capitalize">
            {row.original.movement_type.replace(/_/g, " ")}
          </Badge>
        ),
      },
      {
        accessorKey: "reference_number",
        header: "Reference",
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.reference_number ?? "—"}</span>
        ),
      },
      {
        accessorKey: "bags_delta",
        header: "Bags Change",
        cell: ({ row }) => (
          <span
            className={`font-semibold tabular-nums ${
              row.original.bags_delta > 0 ? "text-emerald-700" : "text-red-700"
            }`}
          >
            {row.original.bags_delta > 0
              ? `+${row.original.bags_delta}`
              : row.original.bags_delta}{" "}
            ({bagsToKg(Math.abs(row.original.bags_delta))} kg)
          </span>
        ),
      },
      {
        accessorKey: "balance_after_bags",
        header: "Balance After",
        cell: ({ row }) => (
          <span className="tabular-nums">{row.original.balance_after_bags} bags</span>
        ),
      },
      {
        accessorKey: "reason",
        header: "Reason / Notes",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.reason ?? "—"}
          </span>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      {/* Top KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard
          title="Total Stock in Bags"
          value={`${new Intl.NumberFormat("en-PK").format(totalBags)} Boriyan`}
          subtitle={formatBagsWithKg(totalBags)}
          icon={<PackageCheck className="h-5 w-5" />}
          tone="success"
        />
        <KpiCard
          title="Total Stock Valuation"
          value={formatPKR(totalValue)}
          subtitle="Weighted average inventory cost"
          icon={<ArrowLeftRight className="h-5 w-5" />}
          tone="default"
        />
        <KpiCard
          title="Low Stock Alerts"
          value={String(lowStockCount)}
          subtitle="Active Markas at or below threshold"
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={lowStockCount > 0 ? "warning" : "success"}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Stock updates automatically via Purchases &amp; Sales. Use Stock Adjustment only for
          damage, spillage, or verified physical counts.
        </p>
        <Button
          type="button"
          onClick={() => {
            if (!markaId && data.markas[0]) setMarkaId(data.markas[0].id);
            setAdjOpen(true);
          }}
        >
          <SlidersHorizontal className="h-4 w-4" />
          Stock Adjustment
        </Button>
      </div>

      <Tabs defaultValue="summary">
        <TabsList>
          <TabsTrigger value="summary">Stock Summary</TabsTrigger>
          <TabsTrigger value="markas">Manage Markas</TabsTrigger>
          <TabsTrigger value="movements">Movement History</TabsTrigger>
        </TabsList>

        <TabsContent value="summary">
          <div className="rounded-xl border border-border bg-white overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Marka</TableHead>
                  <TableHead className="text-right">Opening</TableHead>
                  <TableHead className="text-right">Purchased</TableHead>
                  <TableHead className="text-right">Sold</TableHead>
                  <TableHead className="text-right">Adjusted</TableHead>
                  <TableHead className="text-right">Available (Boriyan)</TableHead>
                  <TableHead className="text-right">Weight (KG)</TableHead>
                  <TableHead className="text-right">Stock Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.breakdowns.map(({ marka, purchasedBags, soldBags, adjustedNetBags }) => {
                  const isLow =
                    marka.is_active &&
                    marka.current_stock_bags <= marka.low_stock_threshold;
                  return (
                    <TableRow key={marka.id}>
                      <TableCell>
                        <Link
                          href={`/inventory/${marka.id}`}
                          className="font-semibold text-primary hover:underline"
                        >
                          {marka.name}
                        </Link>
                        {!marka.is_active && (
                          <span className="ml-2 text-xs text-muted-foreground">(Disabled)</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {marka.opening_stock_bags}
                      </TableCell>
                      <TableCell className="text-right text-emerald-700 tabular-nums">
                        +{purchasedBags}
                      </TableCell>
                      <TableCell className="text-right text-slate-700 tabular-nums">
                        -{soldBags}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {adjustedNetBags > 0 ? `+${adjustedNetBags}` : adjustedNetBags}
                      </TableCell>
                      <TableCell className="text-right font-bold tabular-nums">
                        <span className={isLow ? "text-amber-700" : "text-slate-900"}>
                          {marka.current_stock_bags} bags
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground tabular-nums">
                        {new Intl.NumberFormat("en-PK").format(
                          bagsToKg(marka.current_stock_bags)
                        )}{" "}
                        kg
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatPKR(marka.total_inventory_cost)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="markas">
          <MarkasManager markas={data.markas} />
        </TabsContent>

        <TabsContent value="movements">
          <DataTable
            columns={movementColumns}
            data={data.movements}
            searchPlaceholder="Search movements by Marka, reference, or reason..."
            emptyTitle="No stock movements recorded yet"
            emptyDescription="Every purchase, sale, and adjustment automatically logs a movement here."
          />
        </TabsContent>
      </Tabs>

      {/* Stock Adjustment Modal */}
      <Dialog open={adjOpen} onOpenChange={setAdjOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Stock Adjustment</DialogTitle>
            <DialogDescription>
              Adjustments create a permanent movement entry and never silently overwrite stock.
            </DialogDescription>
          </DialogHeader>

          {data.markas.length === 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              No Rice Markas added yet. Add a Marka in the <strong>Manage Markas</strong> tab first.
            </div>
          )}

          <form onSubmit={handleAdjustSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Rice Marka</Label>
              <Select value={markaId} onValueChange={setMarkaId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select Marka" />
                </SelectTrigger>
                <SelectContent>
                  {data.markas.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name} ({m.current_stock_bags} bags in stock)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Adjustment Type</Label>
                <Select
                  value={direction}
                  onValueChange={(v) => setDirection(v as "in" | "out")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="out">Deduct Stock (Damage / Shortage)</SelectItem>
                    <SelectItem value="in">Add Stock (Found / Opening)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="adj-date">Date</Label>
                <Input
                  id="adj-date"
                  type="date"
                  value={adjDate}
                  onChange={(e) => setAdjDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="adj-bags">Bags (Whole Boriyan)</Label>
                <Input
                  id="adj-bags"
                  type="number"
                  min={1}
                  step={1}
                  value={bags}
                  onChange={(e) => setBags(e.target.value)}
                  required
                />
                {selectedMarka && (
                  <p className="text-xs text-muted-foreground">
                    Available: {selectedMarka.current_stock_bags} bags (
                    {bagsToKg(selectedMarka.current_stock_bags)} kg)
                  </p>
                )}
              </div>

              {direction === "in" && (
                <div className="space-y-1.5">
                  <Label htmlFor="adj-cost">Unit Cost / Bag (PKR, Optional)</Label>
                  <Input
                    id="adj-cost"
                    type="number"
                    min={0}
                    step="1"
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                    placeholder={
                      selectedMarka ? String(selectedMarka.avg_cost_per_bag) : "0"
                    }
                  />
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adj-reason">Reason *</Label>
              <Input
                id="adj-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Torn bags during loading / Physical count match"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="adj-notes">Notes (Optional)</Label>
              <Textarea
                id="adj-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAdjOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Saving..." : "Record Adjustment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
