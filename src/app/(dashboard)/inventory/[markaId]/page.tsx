import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getMarkaDetail } from "@/lib/queries/markas";
import { formatPKR } from "@/lib/money";
import { formatBagsWithKg } from "@/lib/units";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

export default async function MarkaDetailPage({
  params,
}: {
  params: Promise<{ markaId: string }>;
}) {
  const { markaId } = await params;
  const { marka, purchases, sales, movements } = await getMarkaDetail(markaId);

  if (!marka) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button asChild variant="outline" size="sm">
            <Link href="/inventory">
              <ArrowLeft className="h-4 w-4" />
              Back to Inventory
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900">{marka.name}</h2>
              <Badge variant={marka.is_active ? "success" : "secondary"}>
                {marka.is_active ? "Active" : "Disabled"}
              </Badge>
            </div>
            {marka.description && (
              <p className="text-xs text-muted-foreground">{marka.description}</p>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Current Stock</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {marka.current_stock_bags} Bags
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {formatBagsWithKg(marka.current_stock_bags)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Average Purchase Cost</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {formatPKR(marka.avg_cost_per_bag)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Perpetual Weighted Average / Bori
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Stock Value</CardDescription>
            <CardTitle className="text-2xl text-emerald-700 tabular-nums">
              {formatPKR(marka.total_inventory_cost)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Remaining inventory valuation
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Low Stock Alert</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {marka.low_stock_threshold} Bags
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Opening stock: {marka.opening_stock_bags} bags
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Purchase History</CardTitle>
            <CardDescription>Stock received for {marka.name}</CardDescription>
          </CardHeader>
          <CardContent>
            {purchases.length === 0 ? (
              <EmptyState
                title="No purchases yet"
                description="Purchases for this Marka will appear here."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Purchase #</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Supplier</TableHead>
                    <TableHead className="text-right">Bags</TableHead>
                    <TableHead className="text-right">Cost/Bag</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {purchases.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-mono text-xs">
                        {p.purchases?.purchase_number ?? "—"}
                      </TableCell>
                      <TableCell>{p.purchases?.purchase_date ?? "—"}</TableCell>
                      <TableCell>{p.purchases?.suppliers?.name ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{p.bags}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatPKR(p.purchase_price_per_bag)}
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
            <CardTitle>Sales History</CardTitle>
            <CardDescription>Invoices containing {marka.name}</CardDescription>
          </CardHeader>
          <CardContent>
            {sales.length === 0 ? (
              <EmptyState
                title="No sales yet"
                description="Sales of this Marka will appear here."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice #</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead className="text-right">Bags</TableHead>
                    <TableHead className="text-right">Price/Bag</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sales.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-xs">
                        {s.sales?.invoice_number ?? "—"}
                      </TableCell>
                      <TableCell>{s.sales?.sale_date ?? "—"}</TableCell>
                      <TableCell>{s.sales?.customers?.name ?? "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{s.bags}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatPKR(s.price_per_bag)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Stock Movement Ledger</CardTitle>
          <CardDescription>Complete audit trail of stock changes</CardDescription>
        </CardHeader>
        <CardContent>
          {movements.length === 0 ? (
            <EmptyState
              title="No stock movements yet"
              description="Movements are recorded automatically for every opening balance, purchase, sale, and adjustment."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead className="text-right">Change (Bags)</TableHead>
                  <TableHead className="text-right">Balance After</TableHead>
                  <TableHead>Reason</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movements.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>{m.movement_date}</TableCell>
                    <TableCell className="capitalize">
                      {m.movement_type.replace(/_/g, " ")}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {m.reference_number ?? "—"}
                    </TableCell>
                    <TableCell
                      className={`text-right font-semibold tabular-nums ${
                        m.bags_delta > 0 ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      {m.bags_delta > 0 ? `+${m.bags_delta}` : m.bags_delta}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {m.balance_after_bags} bags
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {m.reason ?? "—"}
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
