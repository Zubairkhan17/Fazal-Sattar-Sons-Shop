"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Banknote,
  Calendar,
  CreditCard,
  PackagePlus,
  Receipt,
  ShoppingCart,
  TrendingUp,
  Users,
  Wallet,
  Warehouse,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardData } from "@/lib/queries/dashboard";
import { formatPKR } from "@/lib/money";
import { formatBagsWithKg } from "@/lib/units";
import { KpiCard } from "@/components/shared/kpi-card";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function DashboardView({ data }: { data: DashboardData }) {
  const router = useRouter();

  const handleDateChange = (nextDate: string) => {
    if (!nextDate) return;
    router.push(`/?date=${nextDate}`);
  };

  return (
    <div className="space-y-6">
      {/* Date Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Business Overview</h2>
          <p className="text-xs text-muted-foreground">
            Live database figures for{" "}
            <span className="font-medium text-foreground">{data.selectedDate}</span> (1 Bori = 20 KG)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <Input
            type="date"
            value={data.selectedDate}
            onChange={(e) => handleDateChange(e.target.value)}
            className="w-44"
            aria-label="Filter dashboard by date"
          />
        </div>
      </div>

      {/* 8 KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Today's Total Sales"
          value={formatPKR(data.kpis.todayTotalSales)}
          subtitle="Completed invoices on selected date"
          icon={<ShoppingCart className="h-5 w-5" />}
          tone="success"
        />
        <KpiCard
          title="Today's Received Payments"
          value={formatPKR(data.kpis.todayReceivedPayments)}
          subtitle="Cash & bank receipts today"
          icon={<Wallet className="h-5 w-5" />}
          tone="success"
        />
        <KpiCard
          title="Today's Credit Sales"
          value={formatPKR(data.kpis.todayCreditSales)}
          subtitle="Unpaid portion of today's sales"
          icon={<CreditCard className="h-5 w-5" />}
          tone="warning"
        />
        <KpiCard
          title="Total Outstanding Balance"
          value={formatPKR(data.kpis.totalOutstandingBalance)}
          subtitle="Total customer Udhar receivable"
          icon={<Users className="h-5 w-5" />}
          tone="danger"
        />
        <KpiCard
          title="Total Rice Stock"
          value={`${new Intl.NumberFormat("en-PK").format(data.kpis.totalRiceStockBags)} Bags`}
          subtitle={formatBagsWithKg(data.kpis.totalRiceStockBags)}
          icon={<Warehouse className="h-5 w-5" />}
          tone="default"
        />
        <KpiCard
          title="Today's Purchases"
          value={formatPKR(data.kpis.todayPurchases)}
          subtitle="Stock bought on selected date"
          icon={<PackagePlus className="h-5 w-5" />}
          tone="default"
        />
        <KpiCard
          title="Today's Expenses"
          value={formatPKR(data.kpis.todayExpenses)}
          subtitle="Transport, labour & shop costs"
          icon={<Receipt className="h-5 w-5" />}
          tone="warning"
        />
        <KpiCard
          title="Estimated Profit"
          value={formatPKR(data.kpis.estimatedProfit)}
          subtitle="Sales − COGS − Expenses"
          icon={<TrendingUp className="h-5 w-5" />}
          tone={data.kpis.estimatedProfit >= 0 ? "success" : "danger"}
        />
      </div>

      {/* Charts Row: Weekly Sales + Marka-wise Sales */}
      <div className="grid gap-6 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>7-Day Sales Overview</CardTitle>
            <CardDescription>
              Daily sales revenue ending {data.selectedDate}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {data.weeklySalesChart.every((d) => d.salesAmount === 0) ? (
              <EmptyState
                title="No sales in this 7-day window"
                description="Record a sale to see daily sales trends here."
              />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.weeklySalesChart}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    tickFormatter={(v) => `Rs.${Math.round(Number(v) / 1000)}k`}
                  />
                  <Tooltip
                    formatter={(value) => [formatPKR(Number(value ?? 0)), "Sales"]}
                  />
                  <Bar dataKey="salesAmount" fill="#15803d" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Marka-wise Sales (7 Days)</CardTitle>
              <CardDescription>Bags sold &amp; revenue per rice variety</CardDescription>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href="/reports">Full Report</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.markaSalesOverview.length === 0 ? (
              <EmptyState
                title="No Marka sales yet"
                description="Marka breakdown will populate as sales are recorded."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Marka</TableHead>
                    <TableHead className="text-right">Bags</TableHead>
                    <TableHead className="text-right">Sales</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.markaSalesOverview.map((m) => (
                    <TableRow key={m.markaName}>
                      <TableCell className="font-medium">{m.markaName}</TableCell>
                      <TableCell className="text-right tabular-nums">{m.bagsSold}</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatPKR(m.totalSales)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Operational Lists: Recent Sales, Recent Payments, Low Stock, Outstanding Customers, Recent Purchases */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Sales</CardTitle>
              <CardDescription>Latest customer invoices</CardDescription>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href="/sales">View All</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.recentSales.length === 0 ? (
              <EmptyState
                title="No sales recorded yet"
                description="Create your first rice sale to generate an invoice."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Bags</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recentSales.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-xs">{s.invoice_number}</TableCell>
                      <TableCell>
                        <p className="font-medium">{s.customer_name}</p>
                        <p className="text-xs text-muted-foreground">{s.marka_name}</p>
                      </TableCell>
                      <TableCell className="tabular-nums">{s.bags}</TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {formatPKR(s.total_amount)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={s.payment_status} />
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
              <CardTitle>Recent Payments</CardTitle>
              <CardDescription>Latest customer collections</CardDescription>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href="/payments">View All</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.recentPayments.length === 0 ? (
              <EmptyState
                title="No payments recorded yet"
                description="Customer payments will appear here."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Receipt</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recentPayments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-mono text-xs">{p.receipt_number}</TableCell>
                      <TableCell>
                        <p className="font-medium">{p.customer_name}</p>
                        <p className="text-xs text-muted-foreground">{p.payment_date}</p>
                      </TableCell>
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
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Low Stock Alerts
              </CardTitle>
              <CardDescription>Markas at or below reorder threshold</CardDescription>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href="/inventory">Inventory</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {data.lowStockMarkas.length === 0 ? (
              <EmptyState
                title="Stock levels look healthy"
                description="No active Markas are currently below their low stock threshold."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Marka</TableHead>
                    <TableHead className="text-right">Available</TableHead>
                    <TableHead className="text-right">Threshold</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.lowStockMarkas.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="font-medium">{m.name}</TableCell>
                      <TableCell className="text-right font-semibold text-amber-700 tabular-nums">
                        {formatBagsWithKg(m.current_stock_bags)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {m.low_stock_threshold} bags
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
              <CardTitle className="flex items-center gap-2">
                <Banknote className="h-4 w-4 text-red-600" />
                Outstanding Customers
              </CardTitle>
              <CardDescription>Top Udhar balances due</CardDescription>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href="/khata">Open Khata</Link>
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
                    <TableHead>Customer</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead className="text-right">Balance Due</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.outstandingCustomers.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell>
                        <Link
                          href={`/khata?customerId=${c.id}`}
                          className="font-medium text-primary hover:underline"
                        >
                          {c.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">{c.customer_code}</p>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {c.phone ?? "No phone"}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-red-700 tabular-nums">
                        {formatPKR(c.outstanding_balance)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Purchases */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Purchases</CardTitle>
            <CardDescription>Latest rice stock arrivals from suppliers</CardDescription>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href="/purchases">View All Purchases</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {data.recentPurchases.length === 0 ? (
            <EmptyState
              title="No purchases recorded yet"
              description="Record a rice purchase from a supplier to add bags to inventory."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Purchase #</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Marka</TableHead>
                  <TableHead className="text-right">Bags</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Payable</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.recentPurchases.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs">{p.purchase_number}</TableCell>
                    <TableCell>{p.purchase_date}</TableCell>
                    <TableCell className="font-medium">{p.supplier_name}</TableCell>
                    <TableCell>{p.marka_name}</TableCell>
                    <TableCell className="text-right tabular-nums">{p.bags}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatPKR(p.total_amount)}
                    </TableCell>
                    <TableCell className="text-right font-medium text-amber-700 tabular-nums">
                      {formatPKR(p.remaining_payable)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
