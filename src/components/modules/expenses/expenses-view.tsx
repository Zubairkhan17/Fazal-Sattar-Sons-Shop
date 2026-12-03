"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { format, startOfMonth } from "date-fns";
import { Calendar, Download, Edit2, Plus, Receipt, RotateCcw, Tags } from "lucide-react";
import { toast } from "sonner";
import type { LegacyColumnDef } from "@tanstack/react-table/legacy";
import type { Expense, ExpenseCategory, PaymentMethod } from "@/types/database";
import {
  createExpenseAction,
  createExpenseCategoryAction,
  reverseExpenseAction,
  updateExpenseAction,
} from "@/actions/expenses";
import { addPKR, formatPKR, sumPKR } from "@/lib/money";
import { downloadCsv } from "@/lib/csv";
import { KpiCard } from "@/components/shared/kpi-card";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

export function ExpensesView({
  expenses,
  categories,
}: {
  expenses: Expense[];
  categories: ExpenseCategory[];
}) {
  const router = useRouter();
  const activeCategories = categories.filter((c) => c.is_active);

  const [modalOpen, setModalOpen] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [reverseTarget, setReverseTarget] = useState<Expense | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Form
  const [expenseDate, setExpenseDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [categoryId, setCategoryId] = useState(activeCategories[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [notes, setNotes] = useState("");
  const [editReason, setEditReason] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");

  const todayStr = format(new Date(), "yyyy-MM-dd");
  const monthStartStr = format(startOfMonth(new Date()), "yyyy-MM-dd");

  const activeExpenses = useMemo(
    () => expenses.filter((e) => e.status === "active"),
    [expenses]
  );

  const todayTotal = sumPKR(
    activeExpenses.filter((e) => e.expense_date === todayStr).map((e) => e.amount)
  );
  const monthTotal = sumPKR(
    activeExpenses.filter((e) => e.expense_date >= monthStartStr).map((e) => e.amount)
  );

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (categoryFilter !== "all" && e.category_id !== categoryFilter) return false;
      if (fromDate && e.expense_date < fromDate) return false;
      if (toDate && e.expense_date > toDate) return false;
      return true;
    });
  }, [expenses, categoryFilter, fromDate, toDate]);

  const filteredActiveTotal = sumPKR(
    filteredExpenses.filter((e) => e.status === "active").map((e) => e.amount)
  );

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of filteredExpenses) {
      if (e.status !== "active") continue;
      const name = e.expense_categories?.name ?? "Other";
      map.set(name, addPKR(map.get(name) ?? 0, e.amount));
    }
    return Array.from(map.entries())
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total);
  }, [filteredExpenses]);

  const openCreate = () => {
    setEditing(null);
    setExpenseDate(todayStr);
    if (!categoryId && activeCategories[0]) setCategoryId(activeCategories[0].id);
    setAmount("");
    setDescription("");
    setPaymentMethod("cash");
    setNotes("");
    setEditReason("");
    setModalOpen(true);
  };

  const openEdit = (exp: Expense) => {
    setEditing(exp);
    setExpenseDate(exp.expense_date);
    setCategoryId(exp.category_id);
    setAmount(String(exp.amount));
    setDescription(exp.description);
    setPaymentMethod(exp.payment_method);
    setNotes(exp.notes ?? "");
    setEditReason("");
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = editing
        ? await updateExpenseAction({
            id: editing.id,
            expense_date: expenseDate,
            category_id: categoryId,
            amount: Number(amount),
            description,
            payment_method: paymentMethod,
            notes,
            edit_reason: editReason,
          })
        : await createExpenseAction({
            expense_date: expenseDate,
            category_id: categoryId,
            amount: Number(amount),
            description,
            payment_method: paymentMethod,
            notes,
          });

      if (!res.success) {
        toast.error(res.error ?? "Failed to save expense.");
        return;
      }

      toast.success(editing ? "Expense updated (audit logged)." : "Expense recorded.");
      setModalOpen(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleReverse = async (reason: string) => {
    if (!reverseTarget) return;
    setSubmitting(true);
    try {
      const res = await reverseExpenseAction(reverseTarget.id, reason);
      if (!res.success) {
        toast.error(res.error ?? "Failed to reverse expense.");
        return;
      }
      toast.success("Expense reversed.");
      setReverseTarget(null);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await createExpenseCategoryAction({ name: newCategoryName });
      if (!res.success) {
        toast.error(res.error ?? "Failed to add category.");
        return;
      }
      toast.success("Category added.");
      setNewCategoryName("");
      setCatOpen(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      `fazal-sattar-expenses-${todayStr}.csv`,
      ["Date", "Category", "Description", "Method", "Amount", "Status", "Notes"],
      filteredExpenses.map((e) => [
        e.expense_date,
        e.expense_categories?.name ?? "",
        e.description,
        e.payment_method,
        e.amount,
        e.status,
        e.notes ?? "",
      ])
    );
  };

  const columns = useMemo<LegacyColumnDef<Expense, unknown>[]>(
    () => [
      { accessorKey: "expense_date", header: "Date" },
      {
        id: "category",
        header: "Category",
        accessorFn: (r) => r.expense_categories?.name ?? "Other",
        cell: ({ row }) => (
          <span className="font-medium">
            {row.original.expense_categories?.name ?? "—"}
          </span>
        ),
      },
      {
        accessorKey: "description",
        header: "Description",
        cell: ({ row }) => (
          <div>
            <p>{row.original.description}</p>
            {row.original.notes && (
              <p className="text-xs text-muted-foreground">{row.original.notes}</p>
            )}
          </div>
        ),
      },
      {
        accessorKey: "payment_method",
        header: "Method",
        cell: ({ row }) => <span className="capitalize">{row.original.payment_method}</span>,
      },
      {
        accessorKey: "amount",
        header: "Amount",
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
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
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) =>
          row.original.status === "active" ? (
            <div className="flex items-center gap-1">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => openEdit(row.original)}
                title="Edit with audit reason"
              >
                <Edit2 className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-red-700"
                onClick={() => setReverseTarget(row.original)}
                title="Reverse expense"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            </div>
          ) : (
            <span className="text-xs text-muted-foreground">Reversed</span>
          ),
      },
    ],
    []
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard
          title="Today's Expenses"
          value={formatPKR(todayTotal)}
          subtitle={todayStr}
          icon={<Receipt className="h-5 w-5" />}
          tone="warning"
        />
        <KpiCard
          title="This Month's Expenses"
          value={formatPKR(monthTotal)}
          subtitle={`Since ${monthStartStr}`}
          icon={<Calendar className="h-5 w-5" />}
          tone="default"
        />
        <KpiCard
          title="Filtered Active Total"
          value={formatPKR(filteredActiveTotal)}
          subtitle="Reflected in Profit & Loss"
          icon={<Tags className="h-5 w-5" />}
          tone="default"
        />
      </div>

      {categoryTotals.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Category-wise Breakdown (Filtered)</CardTitle>
            <CardDescription>Active expenses grouped by category</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {categoryTotals.map((c) => (
                <div
                  key={c.name}
                  className="rounded-lg border border-border bg-slate-50 px-3 py-1.5 text-xs"
                >
                  <span className="text-muted-foreground">{c.name}:</span>{" "}
                  <span className="font-semibold tabular-nums">{formatPKR(c.total)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="grid gap-3 rounded-xl border border-border bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1">
          <Label className="text-xs">Category</Label>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((c) => (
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

        <div className="flex items-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={() => {
              setCategoryFilter("all");
              setFromDate("");
              setToDate("");
            }}
          >
            Reset
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (filteredExpenses.length === 0) {
                toast.info("No expenses to export.");
                return;
              }
              handleExportCsv();
            }}
          >
            <Download className="h-4 w-4" />
            CSV
          </Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredExpenses}
        searchPlaceholder="Search expense description or category..."
        emptyTitle="No expenses recorded yet"
        emptyDescription="Track transport, labour, electricity, and shop expenses here."
        toolbarExtra={
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => setCatOpen(true)}>
              <Tags className="h-4 w-4" />
              Add Category
            </Button>
            <Button type="button" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Expense
            </Button>
          </div>
        }
      />

      {/* Add/Edit Expense Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Expense" : "Record Business Expense"}</DialogTitle>
            <DialogDescription>
              Active expenses are automatically deducted in Profit &amp; Loss reports.
            </DialogDescription>
          </DialogHeader>

          {activeCategories.length === 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              No expense categories found yet. Click <strong>Add Category</strong> first.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="exp-date">Date</Label>
                <Input
                  id="exp-date"
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeCategories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="exp-amt">Amount (PKR)</Label>
                <Input
                  id="exp-amt"
                  type="number"
                  min={1}
                  step="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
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
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exp-desc">Description *</Label>
              <Input
                id="exp-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Truck freight / Mazdoori loading"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="exp-notes">Notes (Optional)</Label>
              <Textarea
                id="exp-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            {editing && (
              <div className="space-y-1.5">
                <Label htmlFor="exp-reason">Reason for Edit (Audit Trail) *</Label>
                <Input
                  id="exp-reason"
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="e.g. Corrected bill amount"
                  required
                />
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
                {submitting ? "Saving..." : editing ? "Save Changes" : "Record Expense"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add Category Modal */}
      <Dialog open={catOpen} onOpenChange={setCatOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Expense Category</DialogTitle>
            <DialogDescription>
              Create a new category for tracking shop or godown expenses.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateCategory} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-cat">Category Name</Label>
              <Input
                id="new-cat"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="e.g. Godown Rent"
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCatOpen(false)}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Adding..." : "Add Category"}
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
        title="Reverse Expense Entry?"
        description="Instead of deleting financial history, this marks the expense as reversed and excludes it from profit calculations."
        confirmLabel="Reverse Expense"
        requireReason
        isSubmitting={submitting}
        onConfirm={handleReverse}
      />
    </div>
  );
}
