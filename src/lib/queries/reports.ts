import { endOfMonth, endOfWeek, format, startOfMonth, startOfWeek } from "date-fns";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";
import { addPKR, sumPKR } from "@/lib/money";
import {
  aggregateCustomerSales,
  aggregateMarkaSales,
  computeProfitAndLoss,
  type CustomerSaleAggregate,
  type MarkaSaleAggregate,
  type ProfitLossSummary,
  type SaleReportInput,
} from "@/lib/reports";
import type {
  Customer,
  CustomerPayment,
  Expense,
  InventoryMovement,
  Purchase,
  RiceMarka,
  Supplier,
} from "@/types/database";

export type ReportPreset = "daily" | "weekly" | "monthly" | "custom";

export interface ReportsPayload {
  configured: boolean;
  preset: ReportPreset;
  fromDate: string;
  toDate: string;
  markaSales: {
    rows: MarkaSaleAggregate[];
    totalBags: number;
    totalRevenue: number;
    totalCogs: number;
    totalGrossProfit: number;
  };
  customerSales: CustomerSaleAggregate[];
  outstandingCustomers: Customer[];
  paymentsCollected: CustomerPayment[];
  totalPaymentsCollected: number;
  purchases: Purchase[];
  totalPurchasesAmount: number;
  outstandingSuppliers: Supplier[];
  markas: RiceMarka[];
  movements: InventoryMovement[];
  expenses: Expense[];
  expenseByCategory: Array<{ categoryName: string; total: number }>;
  profitAndLoss: ProfitLossSummary;
}

export function resolveReportRange(
  preset: ReportPreset,
  anchorDateInput?: string,
  fromInput?: string,
  toInput?: string
): { fromDate: string; toDate: string } {
  const anchor =
    anchorDateInput && /^\d{4}-\d{2}-\d{2}$/.test(anchorDateInput)
      ? new Date(`${anchorDateInput}T00:00:00`)
      : new Date();

  if (preset === "daily") {
    const d = format(anchor, "yyyy-MM-dd");
    return { fromDate: d, toDate: d };
  }
  if (preset === "weekly") {
    return {
      fromDate: format(startOfWeek(anchor, { weekStartsOn: 1 }), "yyyy-MM-dd"),
      toDate: format(endOfWeek(anchor, { weekStartsOn: 1 }), "yyyy-MM-dd"),
    };
  }
  if (preset === "monthly") {
    return {
      fromDate: format(startOfMonth(anchor), "yyyy-MM-dd"),
      toDate: format(endOfMonth(anchor), "yyyy-MM-dd"),
    };
  }

  const today = format(anchor, "yyyy-MM-dd");
  return {
    fromDate: fromInput && /^\d{4}-\d{2}-\d{2}$/.test(fromInput) ? fromInput : today,
    toDate: toInput && /^\d{4}-\d{2}-\d{2}$/.test(toInput) ? toInput : today,
  };
}

export async function getReportsData(options: {
  preset?: ReportPreset;
  date?: string;
  from?: string;
  to?: string;
}): Promise<ReportsPayload> {
  const preset: ReportPreset = options.preset ?? "weekly";
  const { fromDate, toDate } = resolveReportRange(
    preset,
    options.date,
    options.from,
    options.to
  );

  if (!isSupabaseServerConfigured()) {
    return {
      configured: false,
      preset,
      fromDate,
      toDate,
      markaSales: {
        rows: [],
        totalBags: 0,
        totalRevenue: 0,
        totalCogs: 0,
        totalGrossProfit: 0,
      },
      customerSales: [],
      outstandingCustomers: [],
      paymentsCollected: [],
      totalPaymentsCollected: 0,
      purchases: [],
      totalPurchasesAmount: 0,
      outstandingSuppliers: [],
      markas: [],
      movements: [],
      expenses: [],
      expenseByCategory: [],
      profitAndLoss: computeProfitAndLoss({
        salesRevenue: 0,
        costOfGoodsSold: 0,
        operatingExpenses: 0,
        remainingInventoryValuation: 0,
        totalStockBags: 0,
      }),
    };
  }

  const supabase = await createClient();

  const [
    salesRes,
    paymentsRes,
    customersRes,
    purchasesRes,
    suppliersRes,
    markasRes,
    movementsRes,
    expensesRes,
  ] = await Promise.all([
    supabase
      .from("sales")
      .select(
        "id, customer_id, total_amount, amount_received, remaining_balance, customers(name), sale_items(marka_id, bags, line_total, cost_of_goods_sold, rice_markas(name))"
      )
      .gte("sale_date", fromDate)
      .lte("sale_date", toDate)
      .eq("status", "completed"),
    supabase
      .from("customer_payments")
      .select("*, customers(name, customer_code)")
      .gte("payment_date", fromDate)
      .lte("payment_date", toDate)
      .eq("status", "completed")
      .order("payment_date", { ascending: false }),
    supabase
      .from("customers")
      .select("*")
      .gt("outstanding_balance", 0)
      .order("outstanding_balance", { ascending: false }),
    supabase
      .from("purchases")
      .select("*, suppliers(name, supplier_code), purchase_items(*, rice_markas(name))")
      .gte("purchase_date", fromDate)
      .lte("purchase_date", toDate)
      .eq("status", "completed")
      .order("purchase_date", { ascending: false }),
    supabase
      .from("suppliers")
      .select("*")
      .gt("outstanding_payable", 0)
      .order("outstanding_payable", { ascending: false }),
    supabase.from("rice_markas").select("*").order("name", { ascending: true }),
    supabase
      .from("inventory_movements")
      .select("*, rice_markas(name)")
      .gte("movement_date", fromDate)
      .lte("movement_date", toDate)
      .order("movement_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("expenses")
      .select("*, expense_categories(name)")
      .gte("expense_date", fromDate)
      .lte("expense_date", toDate)
      .eq("status", "active")
      .order("expense_date", { ascending: false }),
  ]);

  const saleInputs: SaleReportInput[] = (salesRes.data ?? []).map((s) => {
    const cust = s.customers as unknown as { name: string } | null;
    const items =
      (s.sale_items as unknown as Array<{
        marka_id: string;
        bags: number;
        line_total: number;
        cost_of_goods_sold: number;
        rice_markas: { name: string } | null;
      }> | null) ?? [];

    return {
      id: s.id,
      customer_id: s.customer_id,
      customer_name: cust?.name ?? "Unknown",
      total_amount: Number(s.total_amount),
      amount_received: Number(s.amount_received),
      remaining_balance: Number(s.remaining_balance),
      items: items.map((i) => ({
        marka_id: i.marka_id,
        marka_name: i.rice_markas?.name ?? "Unknown",
        bags: Number(i.bags),
        line_total: Number(i.line_total),
        cost_of_goods_sold: Number(i.cost_of_goods_sold),
      })),
    };
  });

  const markaSales = aggregateMarkaSales(saleInputs);
  const customerSales = aggregateCustomerSales(saleInputs);
  const paymentsCollected = (paymentsRes.data ?? []) as CustomerPayment[];
  const totalPaymentsCollected = sumPKR(paymentsCollected.map((p) => Number(p.amount)));
  const purchases = (purchasesRes.data ?? []) as Purchase[];
  const totalPurchasesAmount = sumPKR(purchases.map((p) => Number(p.total_amount)));
  const markas = (markasRes.data ?? []) as RiceMarka[];
  const expenses = (expensesRes.data ?? []) as Expense[];

  const catMap = new Map<string, number>();
  for (const exp of expenses) {
    const name = exp.expense_categories?.name ?? "Other";
    catMap.set(name, addPKR(catMap.get(name) ?? 0, Number(exp.amount)));
  }
  const expenseByCategory = Array.from(catMap.entries())
    .map(([categoryName, total]) => ({ categoryName, total }))
    .sort((a, b) => b.total - a.total);

  const operatingExpenses = sumPKR(expenses.map((e) => Number(e.amount)));
  const remainingInventoryValuation = sumPKR(
    markas.map((m) => Number(m.total_inventory_cost))
  );
  const totalStockBags = markas.reduce((acc, m) => acc + Number(m.current_stock_bags), 0);

  const profitAndLoss = computeProfitAndLoss({
    salesRevenue: markaSales.totalRevenue,
    costOfGoodsSold: markaSales.totalCogs,
    operatingExpenses,
    remainingInventoryValuation,
    totalStockBags,
  });

  return {
    configured: true,
    preset,
    fromDate,
    toDate,
    markaSales,
    customerSales,
    outstandingCustomers: (customersRes.data ?? []) as Customer[],
    paymentsCollected,
    totalPaymentsCollected,
    purchases,
    totalPurchasesAmount,
    outstandingSuppliers: (suppliersRes.data ?? []) as Supplier[],
    markas,
    movements: (movementsRes.data ?? []) as InventoryMovement[],
    expenses,
    expenseByCategory,
    profitAndLoss,
  };
}
