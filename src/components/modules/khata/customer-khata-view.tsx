"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Download, Printer, Wallet } from "lucide-react";
import type { Customer } from "@/types/database";
import type { CustomerKhataData } from "@/lib/queries/khata";
import { formatPKR } from "@/lib/money";
import { downloadCsv } from "@/lib/csv";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/shared/empty-state";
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

interface CustomerKhataViewProps {
  customers: Customer[];
  selectedCustomerId: string;
  fromDate: string;
  toDate: string;
  khataData: CustomerKhataData;
}

export function CustomerKhataView({
  customers,
  selectedCustomerId,
  fromDate,
  toDate,
  khataData,
}: CustomerKhataViewProps) {
  const router = useRouter();
  const [from, setFrom] = useState(fromDate);
  const [to, setTo] = useState(toDate);

  const navigateWithFilters = (custId: string, nextFrom: string, nextTo: string) => {
    const params = new URLSearchParams();
    if (custId) params.set("customerId", custId);
    if (nextFrom) params.set("from", nextFrom);
    if (nextTo) params.set("to", nextTo);
    router.push(`/khata?${params.toString()}`);
  };

  const handleExportCsv = () => {
    if (!khataData.customer) return;
    downloadCsv(
      `khata-${khataData.customer.customer_code}-${format(new Date(), "yyyy-MM-dd")}.csv`,
      ["Date", "Type", "Reference", "Description", "Debit (Sale)", "Credit (Payment)", "Running Balance"],
      khataData.ledger.rows.map((r) => [
        r.date,
        r.type,
        r.referenceNumber,
        r.description,
        r.debit,
        r.credit,
        r.runningBalance,
      ])
    );
  };

  const { customer, ledger, settings } = khataData;
  const businessName = settings?.business_name ?? "Fazal Sattar & Sons";

  return (
    <div className="space-y-6">
      {/* Filter Controls */}
      <div className="no-print grid gap-3 rounded-xl border border-border bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="space-y-1 lg:col-span-2">
          <Label className="text-xs">Select Customer</Label>
          <Select
            value={selectedCustomerId}
            onValueChange={(val) => navigateWithFilters(val, from, to)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Choose a customer..." />
            </SelectTrigger>
            <SelectContent>
              {customers.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name} ({c.customer_code}) — Bal: {formatPKR(c.outstanding_balance)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">From Date</Label>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>

        <div className="space-y-1">
          <Label className="text-xs">To Date</Label>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>

        <div className="flex items-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={() => navigateWithFilters(selectedCustomerId, from, to)}
            disabled={!selectedCustomerId}
          >
            Apply
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setFrom("");
              setTo("");
              navigateWithFilters(selectedCustomerId, "", "");
            }}
            disabled={!selectedCustomerId}
          >
            Clear
          </Button>
        </div>
      </div>

      {!customer ? (
        <EmptyState
          title="Select a customer to view their Khata"
          description="Choose any wholesale or retail customer above to see their chronological sales, payments, and running balance."
        />
      ) : (
        <div className="print-sheet space-y-5 rounded-xl border border-border bg-white p-6">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {businessName} — Customer Khata / Ledger
              </p>
              <h2 className="mt-1 text-2xl font-bold text-slate-900">{customer.name}</h2>
              <p className="text-xs text-muted-foreground">
                {customer.customer_code}
                {customer.phone ? ` • ${customer.phone}` : ""}
                {customer.address ? ` • ${customer.address}` : ""}
              </p>
              {(fromDate || toDate) && (
                <p className="mt-1 text-xs font-medium text-slate-700">
                  Period: {fromDate || "Beginning"} to {toDate || "Today"}
                </p>
              )}
            </div>

            <div className="no-print flex flex-wrap gap-2">
              <Button asChild size="sm" variant="outline">
                <Link href={`/payments?customerId=${customer.id}`}>
                  <Wallet className="h-4 w-4" />
                  Record Payment
                </Link>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleExportCsv}
                disabled={ledger.rows.length === 0}
              >
                <Download className="h-4 w-4" />
                CSV
              </Button>
              <Button type="button" size="sm" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                Print Ledger
              </Button>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Debit (Sales + Opening)</CardDescription>
                <CardTitle className="text-xl tabular-nums">
                  {formatPKR(ledger.totalDebit)}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Credit (Payments)</CardDescription>
                <CardTitle className="text-xl text-emerald-700 tabular-nums">
                  {formatPKR(ledger.totalCredit)}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Current Outstanding Balance</CardDescription>
                <CardTitle
                  className={`text-xl tabular-nums ${
                    ledger.closingBalance > 0 ? "text-red-700" : "text-slate-900"
                  }`}
                >
                  {formatPKR(ledger.closingBalance)}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 text-xs text-muted-foreground">
                Account balance: {formatPKR(customer.outstanding_balance)}
              </CardContent>
            </Card>
          </div>

          {/* Chronological Ledger Table */}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Debit (Sale)</TableHead>
                <TableHead className="text-right">Credit (Paid)</TableHead>
                <TableHead className="text-right">Running Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ledger.broughtForwardBalance !== 0 && (
                <TableRow className="bg-slate-50/80 font-medium">
                  <TableCell>{fromDate || customer.created_at.slice(0, 10)}</TableCell>
                  <TableCell>Opening</TableCell>
                  <TableCell className="font-mono text-xs">B/F</TableCell>
                  <TableCell>
                    {fromDate ? "Balance brought forward" : "Opening customer balance"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatPKR(ledger.broughtForwardBalance)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">—</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatPKR(ledger.broughtForwardBalance)}
                  </TableCell>
                </TableRow>
              )}

              {ledger.rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    No transactions in the selected period.
                  </TableCell>
                </TableRow>
              ) : (
                ledger.rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{row.date}</TableCell>
                    <TableCell className="capitalize">{row.type}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {row.href ? (
                        <Link href={row.href} className="text-primary hover:underline">
                          {row.referenceNumber}
                        </Link>
                      ) : (
                        row.referenceNumber
                      )}
                    </TableCell>
                    <TableCell>{row.description}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {row.debit > 0 ? formatPKR(row.debit) : "—"}
                    </TableCell>
                    <TableCell className="text-right text-emerald-700 tabular-nums">
                      {row.credit > 0 ? formatPKR(row.credit) : "—"}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatPKR(row.runningBalance)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
