"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Printer } from "lucide-react";
import type { ReportPreset, ReportsPayload } from "@/lib/queries/reports";
import { formatPKR, sumPKR } from "@/lib/money";
import { bagsToKg, formatBagsWithKg } from "@/lib/units";
import { downloadCsv } from "@/lib/csv";
import { KpiCard } from "@/components/shared/kpi-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BarChart3, TrendingUp, Wallet, Warehouse } from "lucide-react";

export function ReportsView({ data }: { data: ReportsPayload }) {
  const router = useRouter();
  const [preset, setPreset] = useState<ReportPreset>(data.preset);
  const [anchorDate, setAnchorDate] = useState(data.toDate);
  const [fromDate, setFromDate] = useState(data.fromDate);
  const [toDate, setToDate] = useState(data.toDate);

  const navigateReport = (
    nextPreset: ReportPreset,
    nextAnchor = anchorDate,
    nextFrom = fromDate,
    nextTo = toDate
  ) => {
    const params = new URLSearchParams();
    params.set("preset", nextPreset);
    if (nextPreset === "custom") {
      params.set("from", nextFrom);
      params.set("to", nextTo);
    } else {
      params.set("date", nextAnchor);
    }
    router.push(`/reports?${params.toString()}`);
  };

  const totalOutstandingCustomerBalance = sumPKR(
    data.outstandingCustomers.map((c) => Number(c.outstanding_balance))
  );
  const totalOutstandingSupplierPayable = sumPKR(
    data.outstandingSuppliers.map((s) => Number(s.outstanding_payable))
  );

  return (
    <div className="space-y-6">
      {/* Period Controls */}
      <div className="no-print space-y-3 rounded-xl border border-border bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(["daily", "weekly", "monthly", "custom"] as ReportPreset[]).map((p) => (
              <Button
                key={p}
                type="button"
                size="sm"
                variant={preset === p ? "default" : "outline"}
                className="capitalize"
                onClick={() => {
                  setPreset(p);
                  if (p !== "custom") navigateReport(p, anchorDate);
                }}
              >
                {p}
              </Button>
            ))}
          </div>

          <Button type="button" size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print Current View
          </Button>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {preset !== "custom" ? (
            <div className="space-y-1">
              <Label className="text-xs">Reference Date</Label>
              <Input
                type="date"
                value={anchorDate}
                onChange={(e) => {
                  setAnchorDate(e.target.value);
                  if (e.target.value) navigateReport(preset, e.target.value);
                }}
                className="w-44"
              />
            </div>
          ) : (
            <>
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
              <Button
                type="button"
                onClick={() => navigateReport("custom", anchorDate, fromDate, toDate)}
              >
                Apply Range
              </Button>
            </>
          )}

          <p className="text-xs text-muted-foreground pb-2">
            Showing period:{" "}
            <span className="font-semibold text-foreground">
              {data.fromDate} to {data.toDate}
            </span>
          </p>
        </div>
      </div>

      {/* Top KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Period Sales Revenue"
          value={formatPKR(data.markaSales.totalRevenue)}
          subtitle={`${data.markaSales.totalBags} bags sold`}
          icon={<BarChart3 className="h-5 w-5" />}
          tone="success"
        />
        <KpiCard
          title="Net Operating Profit"
          value={formatPKR(data.profitAndLoss.netOperatingProfit)}
          subtitle={`Gross profit: ${formatPKR(data.profitAndLoss.grossProfit)}`}
          icon={<TrendingUp className="h-5 w-5" />}
          tone={data.profitAndLoss.netOperatingProfit >= 0 ? "success" : "danger"}
        />
        <KpiCard
          title="Payments Collected"
          value={formatPKR(data.totalPaymentsCollected)}
          subtitle={`${data.paymentsCollected.length} receipts in period`}
          icon={<Wallet className="h-5 w-5" />}
          tone="default"
        />
        <KpiCard
          title="Closing Stock Value"
          value={formatPKR(data.profitAndLoss.remainingInventoryValuation)}
          subtitle={formatBagsWithKg(data.profitAndLoss.totalStockBags)}
          icon={<Warehouse className="h-5 w-5" />}
          tone="default"
        />
      </div>

      {/* Report Tabs */}
      <Tabs defaultValue="marka-sales">
        <TabsList className="no-print flex-wrap h-auto gap-1">
          <TabsTrigger value="marka-sales">Marka-wise Sales</TabsTrigger>
          <TabsTrigger value="pnl">Profit &amp; Loss</TabsTrigger>
          <TabsTrigger value="customers">Customer Sales &amp; Balances</TabsTrigger>
          <TabsTrigger value="payments-purchases">Payments &amp; Purchases</TabsTrigger>
          <TabsTrigger value="inventory">Inventory &amp; Movements</TabsTrigger>
          <TabsTrigger value="expenses">Expenses</TabsTrigger>
        </TabsList>

        {/* 1. Marka-wise Sales (Weekly/Period) */}
        <TabsContent value="marka-sales">
          <Card className="print-sheet">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>
                  Marka-wise Sales Report ({data.fromDate} to {data.toDate})
                </CardTitle>
                <CardDescription>
                  Bags sold (Boriyan) and sales revenue per rice variety
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="no-print"
                disabled={data.markaSales.rows.length === 0}
                onClick={() =>
                  downloadCsv(
                    `marka-sales-${data.fromDate}-to-${data.toDate}.csv`,
                    ["Marka", "Bags Sold", "KG Sold", "Total Sales", "COGS", "Gross Profit"],
                    data.markaSales.rows.map((r) => [
                      r.markaName,
                      r.bagsSold,
                      r.kgSold,
                      r.totalSales,
                      r.totalCogs,
                      r.grossProfit,
                    ])
                  )
                }
              >
                <Download className="h-4 w-4" />
                CSV
              </Button>
            </CardHeader>
            <CardContent>
              {data.markaSales.rows.length === 0 ? (
                <EmptyState
                  title="No Marka sales in this period"
                  description="Try choosing a different date or week."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Marka</TableHead>
                      <TableHead className="text-right">Bags Sold (Boriyan)</TableHead>
                      <TableHead className="text-right">Weight (KG)</TableHead>
                      <TableHead className="text-right">Total Sales</TableHead>
                      <TableHead className="text-right">COGS</TableHead>
                      <TableHead className="text-right">Gross Profit</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.markaSales.rows.map((r) => (
                      <TableRow key={r.markaId}>
                        <TableCell className="font-semibold">{r.markaName}</TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {r.bagsSold}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground tabular-nums">
                          {new Intl.NumberFormat("en-PK").format(r.kgSold)} kg
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatPKR(r.totalSales)}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground tabular-nums">
                          {formatPKR(r.totalCogs)}
                        </TableCell>
                        <TableCell className="text-right font-semibold text-emerald-700 tabular-nums">
                          {formatPKR(r.grossProfit)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell className="font-bold">Total</TableCell>
                      <TableCell className="text-right font-bold tabular-nums">
                        {data.markaSales.totalBags}
                      </TableCell>
                      <TableCell className="text-right font-bold tabular-nums">
                        {new Intl.NumberFormat("en-PK").format(
                          bagsToKg(data.markaSales.totalBags)
                        )}{" "}
                        kg
                      </TableCell>
                      <TableCell className="text-right font-bold tabular-nums">
                        {formatPKR(data.markaSales.totalRevenue)}
                      </TableCell>
                      <TableCell className="text-right font-bold tabular-nums">
                        {formatPKR(data.markaSales.totalCogs)}
                      </TableCell>
                      <TableCell className="text-right font-bold text-emerald-700 tabular-nums">
                        {formatPKR(data.markaSales.totalGrossProfit)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 2. Profit & Loss */}
        <TabsContent value="pnl">
          <Card className="print-sheet max-w-3xl">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>
                  Profit &amp; Loss Statement ({data.fromDate} to {data.toDate})
                </CardTitle>
                <CardDescription>
                  Calculated using Perpetual Weighted Average Cost (COGS). Unsold stock is
                  preserved in Inventory Valuation rather than expensed as purchases.
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="no-print"
                onClick={() =>
                  downloadCsv(
                    `profit-and-loss-${data.fromDate}-to-${data.toDate}.csv`,
                    ["Line Item", "Amount (PKR)"],
                    [
                      ["Sales Revenue", data.profitAndLoss.salesRevenue],
                      ["Cost of Goods Sold (WAC)", data.profitAndLoss.costOfGoodsSold],
                      ["Gross Profit", data.profitAndLoss.grossProfit],
                      ["Operating Expenses", data.profitAndLoss.operatingExpenses],
                      ["Net Operating Profit", data.profitAndLoss.netOperatingProfit],
                      [
                        "Remaining Inventory Valuation",
                        data.profitAndLoss.remainingInventoryValuation,
                      ],
                    ]
                  )
                }
              >
                <Download className="h-4 w-4" />
                CSV
              </Button>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="divide-y divide-border rounded-xl border border-border">
                <div className="flex justify-between px-4 py-3 text-sm">
                  <span>Sales Revenue</span>
                  <span className="font-semibold tabular-nums">
                    {formatPKR(data.profitAndLoss.salesRevenue)}
                  </span>
                </div>
                <div className="flex justify-between px-4 py-3 text-sm">
                  <span>Less: Cost of Goods Sold (Perpetual WAC)</span>
                  <span className="font-semibold text-slate-700 tabular-nums">
                    ({formatPKR(data.profitAndLoss.costOfGoodsSold)})
                  </span>
                </div>
                <div className="flex justify-between bg-slate-50 px-4 py-3 text-sm font-bold">
                  <span>
                    Gross Profit ({data.profitAndLoss.grossMarginPercent}% margin)
                  </span>
                  <span className="tabular-nums">
                    {formatPKR(data.profitAndLoss.grossProfit)}
                  </span>
                </div>
                <div className="flex justify-between px-4 py-3 text-sm">
                  <span>Less: Operating Expenses</span>
                  <span className="font-semibold text-amber-700 tabular-nums">
                    ({formatPKR(data.profitAndLoss.operatingExpenses)})
                  </span>
                </div>
                <div className="flex justify-between bg-emerald-50/70 px-4 py-4 text-base font-bold">
                  <span>Net Operating Profit</span>
                  <span
                    className={`tabular-nums ${
                      data.profitAndLoss.netOperatingProfit >= 0
                        ? "text-emerald-800"
                        : "text-red-700"
                    }`}
                  >
                    {formatPKR(data.profitAndLoss.netOperatingProfit)}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-slate-50 p-4 text-sm space-y-1">
                <div className="flex justify-between font-semibold">
                  <span>Current Remaining Inventory Cost (Asset)</span>
                  <span className="tabular-nums">
                    {formatPKR(data.profitAndLoss.remainingInventoryValuation)}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Total stock on hand: {formatBagsWithKg(data.profitAndLoss.totalStockBags)}
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 3. Customer Sales & Balances */}
        <TabsContent value="customers" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Customer-wise Sales ({data.fromDate} to {data.toDate})</CardTitle>
                <CardDescription>Total purchases by each customer in period</CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={data.customerSales.length === 0}
                onClick={() =>
                  downloadCsv(
                    `customer-sales-${data.fromDate}-to-${data.toDate}.csv`,
                    ["Customer", "Invoices", "Bags", "Total Sales", "Received", "Remaining"],
                    data.customerSales.map((c) => [
                      c.customerName,
                      c.invoiceCount,
                      c.bagsSold,
                      c.totalSales,
                      c.amountReceived,
                      c.remainingBalance,
                    ])
                  )
                }
              >
                <Download className="h-4 w-4" />
                CSV
              </Button>
            </CardHeader>
            <CardContent>
              {data.customerSales.length === 0 ? (
                <EmptyState
                  title="No customer sales in this period"
                  description="Customer sales totals will appear here."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Customer</TableHead>
                      <TableHead className="text-right">Invoices</TableHead>
                      <TableHead className="text-right">Bags</TableHead>
                      <TableHead className="text-right">Total Sales</TableHead>
                      <TableHead className="text-right">Paid at Sale</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.customerSales.map((c) => (
                      <TableRow key={c.customerId}>
                        <TableCell>
                          <Link
                            href={`/khata?customerId=${c.customerId}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {c.customerName}
                          </Link>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {c.invoiceCount}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{c.bagsSold}</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatPKR(c.totalSales)}
                        </TableCell>
                        <TableCell className="text-right text-emerald-700 tabular-nums">
                          {formatPKR(c.amountReceived)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Outstanding Customer Balances (Udhar)</CardTitle>
                <CardDescription>
                  Total receivable: {formatPKR(totalOutstandingCustomerBalance)}
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={data.outstandingCustomers.length === 0}
                onClick={() =>
                  downloadCsv(
                    `outstanding-customers.csv`,
                    ["Code", "Name", "Phone", "Outstanding Balance"],
                    data.outstandingCustomers.map((c) => [
                      c.customer_code,
                      c.name,
                      c.phone ?? "",
                      c.outstanding_balance,
                    ])
                  )
                }
              >
                <Download className="h-4 w-4" />
                CSV
              </Button>
            </CardHeader>
            <CardContent>
              {data.outstandingCustomers.length === 0 ? (
                <EmptyState
                  title="No outstanding customer balances"
                  description="All customer accounts are settled."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Code</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead className="text-right">Outstanding</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.outstandingCustomers.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="font-mono text-xs">{c.customer_code}</TableCell>
                        <TableCell>
                          <Link
                            href={`/khata?customerId=${c.id}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {c.name}
                          </Link>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {c.phone ?? "—"}
                        </TableCell>
                        <TableCell className="text-right font-bold text-red-700 tabular-nums">
                          {formatPKR(c.outstanding_balance)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 4. Payments & Purchases */}
        <TabsContent value="payments-purchases" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>
                Payment Collections ({formatPKR(data.totalPaymentsCollected)})
              </CardTitle>
              <CardDescription>
                Completed receipts between {data.fromDate} and {data.toDate}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.paymentsCollected.length === 0 ? (
                <EmptyState
                  title="No payments in this period"
                  description="Customer payments collected during this period will appear here."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Receipt #</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.paymentsCollected.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-mono text-xs">{p.receipt_number}</TableCell>
                        <TableCell>{p.payment_date}</TableCell>
                        <TableCell>{p.customers?.name ?? "—"}</TableCell>
                        <TableCell className="capitalize">{p.payment_method}</TableCell>
                        <TableCell className="text-right font-semibold text-emerald-700 tabular-nums">
                          {formatPKR(p.amount)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                Purchases ({formatPKR(data.totalPurchasesAmount)}) &amp; Supplier Balances (
                {formatPKR(totalOutstandingSupplierPayable)})
              </CardTitle>
              <CardDescription>Stock arrivals and current supplier payables</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {data.outstandingSuppliers.length > 0 && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Supplier</TableHead>
                      <TableHead>Phone</TableHead>
                      <TableHead className="text-right">Outstanding Payable</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.outstandingSuppliers.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>
                          <Link
                            href={`/suppliers/${s.id}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {s.name}
                          </Link>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {s.phone ?? "—"}
                        </TableCell>
                        <TableCell className="text-right font-bold text-amber-700 tabular-nums">
                          {formatPKR(s.outstanding_payable)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* 5. Inventory & Movements */}
        <TabsContent value="inventory">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Inventory Valuation Report</CardTitle>
                <CardDescription>
                  Current stock in Boriyan (20 KG) &amp; Perpetual Weighted Average Cost
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={data.markas.length === 0}
                onClick={() =>
                  downloadCsv(
                    `inventory-report-${data.toDate}.csv`,
                    ["Marka", "Stock (Bags)", "Stock (KG)", "Avg Cost/Bag", "Total Value"],
                    data.markas.map((m) => [
                      m.name,
                      m.current_stock_bags,
                      bagsToKg(m.current_stock_bags),
                      m.avg_cost_per_bag,
                      m.total_inventory_cost,
                    ])
                  )
                }
              >
                <Download className="h-4 w-4" />
                CSV
              </Button>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Marka</TableHead>
                    <TableHead className="text-right">Bags</TableHead>
                    <TableHead className="text-right">KG</TableHead>
                    <TableHead className="text-right">Avg Cost/Bag</TableHead>
                    <TableHead className="text-right">Stock Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.markas.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="font-medium">{m.name}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {m.current_stock_bags}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground tabular-nums">
                        {bagsToKg(m.current_stock_bags)} kg
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatPKR(m.avg_cost_per_bag)}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {formatPKR(m.total_inventory_cost)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 6. Expenses */}
        <TabsContent value="expenses">
          <Card>
            <CardHeader>
              <CardTitle>
                Expenses Report ({formatPKR(data.profitAndLoss.operatingExpenses)})
              </CardTitle>
              <CardDescription>
                Category totals between {data.fromDate} and {data.toDate}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {data.expenseByCategory.length === 0 ? (
                <EmptyState
                  title="No expenses in this period"
                  description="Expenses recorded in this range will appear here."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Total Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.expenseByCategory.map((c) => (
                      <TableRow key={c.categoryName}>
                        <TableCell className="font-medium">{c.categoryName}</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatPKR(c.total)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
