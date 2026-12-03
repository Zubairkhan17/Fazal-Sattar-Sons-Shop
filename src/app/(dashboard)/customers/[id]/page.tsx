import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, MapPin, Phone, Wallet } from "lucide-react";
import { getCustomerProfile } from "@/lib/queries/customers";
import { formatPKR } from "@/lib/money";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const dynamic = "force-dynamic";

export default async function CustomerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { customer, recentSales, recentPayments } = await getCustomerProfile(id);

  if (!customer) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="sm">
            <Link href="/customers">
              <ArrowLeft className="h-4 w-4" />
              Back
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900">{customer.name}</h2>
              <Badge variant="secondary" className="capitalize">
                {customer.customer_type}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Code: {customer.customer_code} • Created{" "}
              {customer.created_at.slice(0, 10)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={`/payments?customerId=${customer.id}`}>
              <Wallet className="h-4 w-4" />
              Record Payment
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href={`/khata?customerId=${customer.id}`}>
              <BookOpen className="h-4 w-4" />
              Open Full Khata
            </Link>
          </Button>
        </div>
      </div>

      {/* Contact & Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Contact Info</CardDescription>
            <CardTitle className="text-sm font-medium space-y-1">
              <div className="flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                <span>{customer.phone || "No phone number"}</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span>{customer.address || "No address provided"}</span>
              </div>
            </CardTitle>
          </CardHeader>
          {customer.notes && (
            <CardContent className="pt-0 text-xs text-muted-foreground">
              Notes: {customer.notes}
            </CardContent>
          )}
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Purchases</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatPKR(customer.total_purchases_amount)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Opening balance: {formatPKR(customer.opening_balance)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Payments</CardDescription>
            <CardTitle className="text-2xl text-emerald-700 tabular-nums">
              {formatPKR(customer.total_payments_amount)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            All recorded receipts
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Outstanding Balance</CardDescription>
            <CardTitle
              className={`text-2xl tabular-nums ${
                Number(customer.outstanding_balance) > 0 ? "text-red-700" : "text-slate-800"
              }`}
            >
              {formatPKR(customer.outstanding_balance)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Current Udhar due
          </CardContent>
        </Card>
      </div>

      {/* Latest Sales & Payments */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Latest Sales</CardTitle>
            <CardDescription>Recent invoices for {customer.name}</CardDescription>
          </CardHeader>
          <CardContent>
            {recentSales.length === 0 ? (
              <EmptyState
                title="No sales yet"
                description="Sales made to this customer will appear here."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Remaining</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentSales.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-xs">
                        <Link href={`/sales/${s.id}`} className="text-primary hover:underline">
                          {s.invoice_number}
                        </Link>
                      </TableCell>
                      <TableCell>{s.sale_date}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatPKR(s.total_amount)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatPKR(s.remaining_balance)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={s.status === "voided" ? "voided" : s.payment_status} />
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
            <CardTitle>Latest Payments</CardTitle>
            <CardDescription>Payment history (immutable receipts)</CardDescription>
          </CardHeader>
          <CardContent>
            {recentPayments.length === 0 ? (
              <EmptyState
                title="No payments yet"
                description="Payments collected from this customer will appear here."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Receipt #</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentPayments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-mono text-xs">{p.receipt_number}</TableCell>
                      <TableCell>{p.payment_date}</TableCell>
                      <TableCell className="capitalize">{p.payment_method}</TableCell>
                      <TableCell className="text-right font-semibold text-emerald-700 tabular-nums">
                        {formatPKR(p.amount)}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={p.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
